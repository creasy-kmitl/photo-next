import {
	and,
	eq,
	exists,
	inArray,
	isNotNull,
	lt,
	ne,
	notExists,
	notInArray,
	or,
	sql,
	type SQL
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { HTTPError } from 'elysia';
import { findAlbumId } from './album';
import { fillCover } from './album-edit';
import type { createDb } from './db';
import { album, albumPhoto, file, photo, storageConnection } from './db/schema';
import { afterwards, getEnv } from './env';
import { deleteOldFaces, forgetPhotos } from './faces/store';
import { openStorage } from './storage';
import { forgottenUpload } from './upload';
import { storageColumns } from './storage/columns';

type Db = ReturnType<typeof createDb>;

export class WrongName extends HTTPError.id('name-does-not-match', 409) {}

const elsewhere = alias(albumPhoto, 'elsewhere');

/**
 * Takes photos out of an album. One that no other album has is marked, for `cleanUp` to delete.
 * The statements are for one batch, so that no photo is left without an album and without the mark.
 */
const takeOut = (db: Db, albumId: string, which?: SQL) =>
	[
		db
			.update(photo)
			.set({ status: 'deleting' })
			.where(
				and(
					exists(
						db
							.select({ id: albumPhoto.photoId })
							.from(albumPhoto)
							.where(and(eq(albumPhoto.albumId, albumId), eq(albumPhoto.photoId, photo.id), which))
					),
					notExists(
						db
							.select({ id: elsewhere.photoId })
							.from(elsewhere)
							.where(and(eq(elsewhere.photoId, photo.id), ne(elsewhere.albumId, albumId)))
					)
				)
			)
			.returning({ id: photo.id }),
		db
			.delete(albumPhoto)
			.where(and(eq(albumPhoto.albumId, albumId), which))
			.returning({ id: albumPhoto.photoId })
	] as const;

/**
 * Takes photos out of an album, and deletes those that are in no other. Follow it with `cleanUp`.
 * With `onlyOf`, leaves the photos that someone else added. Undefined when there is no such album.
 */
export async function removePhotos(db: Db, slugOrId: string, ids: string[], onlyOf?: string) {
	const albumId = await findAlbumId(db, slugOrId, true);
	if (!albumId) return;
	// One value, because D1 takes at most 100 in a query.
	const chosen = sql`(select value from json_each(${JSON.stringify(ids)}))`;
	const [deleted, removed] = await db.batch([
		...takeOut(
			db,
			albumId,
			and(
				sql`${albumPhoto.photoId} in ${chosen}`,
				onlyOf === undefined ? undefined : eq(albumPhoto.addedBy, onlyOf)
			)
		),
		db
			.update(album)
			.set({ thumbnailFileId: null })
			.where(
				and(
					eq(album.id, albumId),
					inArray(
						album.thumbnailFileId,
						db
							.select({ id: photo.thumbFileId })
							.from(photo)
							.where(
								and(
									sql`${photo.id} in ${chosen}`,
									notExists(
										db
											.select({ id: albumPhoto.photoId })
											.from(albumPhoto)
											.where(and(eq(albumPhoto.albumId, albumId), eq(albumPhoto.photoId, photo.id)))
									)
								)
							)
					)
				)
			)
	]);
	await fillCover(db, albumId);
	afterwards(() => forgetPhotos(db, albumId));
	return { removed: removed.length, deleted: deleted.length };
}

/** Deletes an album with its photos. Follow it with `cleanUp`. Undefined when it does not exist. */
export async function deleteAlbum(db: Db, slugOrId: string, name: string) {
	const id = await findAlbumId(db, slugOrId, true);
	if (!id) return;
	const [found] = await db.select({ name: album.name }).from(album).where(eq(album.id, id));
	if (found.name.trim() !== name.trim()) throw new WrongName();
	const [deleted] = await db.batch([...takeOut(db, id), db.delete(album).where(eq(album.id, id))]);
	return { deleted: deleted.length };
}

const thumb = alias(file, 'thumb');
const preview = alias(file, 'preview');

/** Marks uploads that never got their small copies, and that nobody has tried again for a day. */
const markForgotten = (db: Db) => {
	const forgotten = and(
		inArray(photo.status, ['uploading', 'failed']),
		lt(photo.createdAt, new Date(Date.now() - forgottenUpload))
	);
	const ids = db.select({ id: photo.id }).from(photo).where(forgotten);
	return db.batch([
		db.delete(albumPhoto).where(inArray(albumPhoto.photoId, ids)),
		db.update(photo).set({ status: 'deleting' }).where(forgotten)
	]);
};

/** Deletes the covers and logos that were uploaded for an album and that no album has now. */
async function deleteOldPictures(db: Db) {
	const used = (column: typeof album.thumbnailFileId) =>
		db.select({ id: column }).from(album).where(isNotNull(column));
	const old = or(
		and(eq(file.kind, 'album_thumbnail'), notInArray(file.id, used(album.thumbnailFileId))),
		and(eq(file.kind, 'album_logo'), notInArray(file.id, used(album.logoFileId)))
	);
	const files = await db.select({ id: file.id, key: file.key }).from(file).where(old).limit(100);
	for (const { id, key } of files) {
		// The row goes last, so that the next call tries again what failed here.
		await getEnv().FILES.delete(key);
		await db.delete(file).where(eq(file.id, id));
	}
}

/**
 * Deletes the files that nothing uses any more: of photos that are marked or were never finished,
 * old covers and logos, and faces that nobody can search any more. What could not be deleted is tried
 * again by the next call.
 */
export async function cleanUp(db: Db) {
	try {
		await deleteOldFaces(db);
	} catch (error) {
		console.error('Old faces are still there', error);
	}
	await markForgotten(db);
	await deleteOldPictures(db);
	const failed: string[] = [];
	for (;;) {
		const photos = await db
			.select({
				id: photo.id,
				ref: photo.storageRef,
				storage: storageColumns,
				thumb: { id: thumb.id, key: thumb.key },
				preview: { id: preview.id, key: preview.key }
			})
			.from(photo)
			.innerJoin(storageConnection, eq(storageConnection.id, photo.storageConnectionId))
			.leftJoin(thumb, eq(thumb.id, photo.thumbFileId))
			.leftJoin(preview, eq(preview.id, photo.previewFileId))
			.where(
				and(
					eq(photo.status, 'deleting'),
					sql`${photo.id} not in (select value from json_each(${JSON.stringify(failed)}))`
				)
			)
			.limit(20);
		if (!photos.length) break;
		await Promise.all(
			photos.map(async ({ id, ref, storage, ...copies }) => {
				const files = [copies.thumb, copies.preview].filter((copy) => copy !== null);
				try {
					if (ref) await openStorage(storage).delete(ref);
					if (files.length) await getEnv().FILES.delete(files.map(({ key }) => key));
					await db.batch([
						db.delete(photo).where(eq(photo.id, id)),
						...files.map((copy) => db.delete(file).where(eq(file.id, copy.id)))
					]);
				} catch (error) {
					failed.push(id);
					console.error(`The files of photo ${id} are still there`, error);
				}
			})
		);
	}
}
