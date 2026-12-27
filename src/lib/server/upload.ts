import { createHash } from 'node:crypto';
import { and, eq, inArray, lt, or, sql } from 'drizzle-orm';
import { HTTPError } from 'elysia';
import { findAlbumId } from './album';
import type { createDb } from './db';
import { album, albumPhoto, photo, photoSection, section, storageConnection } from './db/schema';
import { openStorage } from './storage';

type Db = ReturnType<typeof createDb>;

const MB = 1024 ** 2;

/** The types we take, and the most bytes a file of each may have. */
export const largestPhoto: Record<string, number> = {
	'image/jpeg': 50 * MB,
	'image/png': 50 * MB,
	'image/webp': 50 * MB,
	'image/heic': 20 * MB,
	'image/heif': 20 * MB
};

/** How many photos one person's browser sends at a time. */
export const uploadsAtOnce = 3;

/** An upload that has not finished by now was given up. */
const longestUpload = 15 * 60 * 1000;

/** One that nobody has come back to by now. `cleanUp` deletes it. */
export const forgottenUpload = 24 * 60 * 60 * 1000;

export class WrongType extends HTTPError.id('photo-type-not-supported', 415) {}
export class TooLarge extends HTTPError.id('photo-too-large', 413) {}
export class NoSize extends HTTPError.id('content-length-needed', 411) {}
export class NoSection extends HTTPError.id('no-such-section', 422) {}
export class Disconnected extends HTTPError.id('storage-disconnected', 409) {}
export class Damaged extends HTTPError.id('photo-damaged', 422) {}
export class NotStored extends HTTPError.id('storage-failed', 502) {}

type NewPhoto = {
	name: string;
	type: string;
	size: number;
	/** SHA-256 of the file, in hex. */
	checksum: string;
	/** Slug of the section to put it in. */
	section?: string;
};

/**
 * The same bytes, checked to be the ones that were promised. The last piece is held back until then,
 * so that a storage never has all of a damaged file and keeps it.
 */
function checked(body: ReadableStream<Uint8Array>, { size, checksum }: NewPhoto) {
	const hash = createHash('sha256');
	let received = 0;
	let last: Uint8Array | undefined;
	// Whoever reads the stream may hide the error behind one of its own.
	const result = { damaged: false };
	const fail = () => {
		result.damaged = true;
		throw new Damaged();
	};
	const stream = body.pipeThrough(
		new TransformStream<Uint8Array, Uint8Array>({
			transform(chunk, controller) {
				received += chunk.byteLength;
				if (received > size) fail();
				hash.update(chunk);
				if (last) controller.enqueue(last);
				last = chunk;
			},
			flush(controller) {
				if (received !== size || hash.digest('hex') !== checksum) fail();
				if (last) controller.enqueue(last);
			}
		})
	);
	return { stream, result };
}

/**
 * Sends an original on to the album's storage while it comes in. The photo stays `uploading`, and
 * so out of sight, until `finishPhoto` gives it its small copies. `ready` tells whether a photo that
 * was there already has them. Undefined when there is no such album.
 */
export async function uploadPhoto(
	db: Db,
	slugOrId: string,
	file: NewPhoto,
	body: ReadableStream<Uint8Array>,
	userId: string
) {
	if (!Object.hasOwn(largestPhoto, file.type)) throw new WrongType();
	if (!file.size) throw new NoSize();
	if (file.size > largestPhoto[file.type]) throw new TooLarge();

	const albumId = await findAlbumId(db, slugOrId, true);
	if (!albumId) return;
	const [{ connectionId, status, storage }] = await db
		.select({
			connectionId: storageConnection.id,
			status: storageConnection.status,
			storage: {
				provider: storageConnection.provider,
				accountId: storageConnection.accountId,
				credentials: storageConnection.credentials
			}
		})
		.from(album)
		.innerJoin(storageConnection, eq(storageConnection.id, album.storageConnectionId))
		.where(eq(album.id, albumId));
	if (status !== 'active') throw new Disconnected();

	const [target] = file.section
		? await db
				.select({ id: section.id })
				.from(section)
				.where(and(eq(section.albumId, albumId), eq(section.slug, file.section)))
		: [];
	if (file.section && !target) throw new NoSection();

	const same = and(eq(albumPhoto.albumId, albumId), eq(albumPhoto.checksum, file.checksum));
	const sameId = db.select({ id: albumPhoto.photoId }).from(albumPhoto).where(same);
	// One that failed, or was given up, must not stand in the way of trying again.
	const now = new Date();
	const givenUp = and(
		inArray(photo.id, sameId),
		or(
			eq(photo.status, 'failed'),
			and(
				eq(photo.status, 'uploading'),
				lt(photo.createdAt, new Date(now.getTime() - longestUpload))
			)
		)
	);
	await db.batch([
		db.update(photo).set({ status: 'deleting' }).where(givenUp),
		db
			.delete(albumPhoto)
			.where(
				and(
					same,
					inArray(
						albumPhoto.photoId,
						db.select({ id: photo.id }).from(photo).where(eq(photo.status, 'deleting'))
					)
				)
			)
	]);

	const id = crypto.randomUUID();
	const drop = () =>
		db.batch([
			db.update(photo).set({ status: 'deleting' }).where(eq(photo.id, id)),
			db.delete(albumPhoto).where(eq(albumPhoto.photoId, id))
		]);
	const { checksum } = file;
	const [, added] = await db.batch([
		db.insert(photo).values({
			id,
			storageConnectionId: connectionId,
			uploadedBy: userId,
			fileName: file.name,
			mimeType: file.type,
			size: file.size,
			checksum,
			takenAt: now
		}),
		db
			.insert(albumPhoto)
			.values({ albumId, photoId: id, checksum, takenAt: now, addedBy: userId })
			.onConflictDoNothing()
			.returning({ id: albumPhoto.photoId })
	]);
	if (!added.length) {
		await db.delete(photo).where(eq(photo.id, id));
		const [first] = await db
			.select({ id: photo.id, status: photo.status })
			.from(albumPhoto)
			.innerJoin(photo, eq(photo.id, albumPhoto.photoId))
			.where(same);
		// The other upload of this photo failed a moment ago.
		if (!first) throw new NotStored();
		if (target)
			await db
				.insert(photoSection)
				.values({ albumId, sectionId: target.id, photoId: first.id })
				.onConflictDoNothing();
		return { id: first.id, duplicate: true, ready: first.status === 'ready' };
	}

	const { stream, result } = checked(body, file);
	try {
		if (target)
			await db.insert(photoSection).values({ albumId, sectionId: target.id, photoId: id });
		const storageRef = await openStorage(storage).upload({
			folder: albumId,
			id,
			name: file.name,
			type: file.type,
			size: file.size,
			body: stream
		});
		const kept = await db
			.update(photo)
			.set({ storageRef })
			.where(eq(photo.id, id))
			.returning({ id: photo.id });
		// Someone deleted the album or the photo in the meantime.
		if (!kept.length) await openStorage(storage).delete(storageRef);
	} catch (error) {
		await drop();
		if (result.damaged) throw new Damaged();
		console.error(`Photo ${id} was not stored`, error);
		throw new NotStored();
	}
	return { id, duplicate: false, ready: false };
}

/** How full the album's storage is. Undefined when there is no such album. */
export async function albumStorage(db: Db, slugOrId: string) {
	const albumId = await findAlbumId(db, slugOrId, true);
	if (!albumId) return;
	const [{ connectionId, ...storage }] = await db
		.select({
			connectionId: storageConnection.id,
			provider: storageConnection.provider,
			accountId: storageConnection.accountId,
			credentials: storageConnection.credentials
		})
		.from(album)
		.innerJoin(storageConnection, eq(storageConnection.id, album.storageConnectionId))
		.where(eq(album.id, albumId));
	const [[{ photos }], usage] = await Promise.all([
		db
			.select({ photos: sql<number>`coalesce(sum(${photo.size}), 0)` })
			.from(photo)
			.where(eq(photo.storageConnectionId, connectionId)),
		openStorage(storage).usage()
	]);
	return { photos, used: usage?.used ?? null, total: usage?.total ?? null, uploadsAtOnce };
}
