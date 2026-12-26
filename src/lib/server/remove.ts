import { and, eq, exists, inArray, ne, notExists, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { HTTPError } from 'elysia';
import { findAlbumId } from './album';
import { fillCover } from './album-edit';
import type { createDb } from './db';
import { album, albumPhoto, file, photo, storageConnection } from './db/schema';
import { getEnv } from './env';
import { openStorage } from './storage';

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
 * Undefined when there is no such album.
 */
export async function removePhotos(db: Db, slugOrId: string, ids: string[]) {
	const albumId = await findAlbumId(db, slugOrId, true);
	if (!albumId) return;
	// One value, because D1 takes at most 100 in a query.
	const chosen = sql`(select value from json_each(${JSON.stringify(ids)}))`;
	const [deleted, removed] = await db.batch([
		...takeOut(db, albumId, sql`${albumPhoto.photoId} in ${chosen}`),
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
							.where(sql`${photo.id} in ${chosen}`)
					)
				)
			)
	]);
	await fillCover(db, albumId);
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

/**
 * Deletes the files of the photos that are marked, and then the photos. A photo whose storage does
 * not answer keeps its mark, so the next call tries again.
 */
export async function cleanUp(db: Db) {
	const failed: string[] = [];
	for (;;) {
		const photos = await db
			.select({
				id: photo.id,
				ref: photo.storageRef,
				storage: {
					provider: storageConnection.provider,
					accountId: storageConnection.accountId,
					credentials: storageConnection.credentials
				},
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
