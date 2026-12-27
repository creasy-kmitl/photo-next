import { and, eq } from 'drizzle-orm';
import { HTTPError } from 'elysia';
import type { Exif } from '../exif';
import { jpegSize } from '../jpeg';
import { largestCopy, previewSide, thumbSide } from '../picture-sizes';
import { findAlbumId } from './album';
import { fillCover } from './album-edit';
import type { createDb } from './db';
import { convertible, ConvertError, toJpeg } from './convert';
import { albumPhoto, file, photo, storageConnection } from './db/schema';
import { getEnv } from './env';
import { storePicture, type Picture } from './files';
import { removePhotos } from './remove';
import { openStorage } from './storage';

type Db = ReturnType<typeof createDb>;

export class NoOriginal extends HTTPError.id('original-missing', 409) {}
export class CopyUnusable extends HTTPError.id('copy-unusable', 422) {}
export class NotConvertible extends HTTPError.id('photo-not-convertible', 422) {}
export class ConvertLimit extends HTTPError.id('convert-limit-reached', 503) {}
export class ConvertFailed extends HTTPError.id('convert-failed', 502) {}

export type Copies = {
	thumb: Uint8Array;
	preview: Uint8Array;
	/** Of the original, the way it is shown. */
	width: number;
	height: number;
	/** When the photo was taken, if the file says so. */
	takenAt?: Date;
	exif?: Exif;
};

function copy(bytes: Uint8Array, longestSide: number): Picture {
	const size = bytes.byteLength <= largestCopy ? jpegSize(bytes) : undefined;
	if (!size?.width || !size.height || Math.max(size.width, size.height) > longestSide)
		throw new CopyUnusable();
	return { bytes, mimeType: 'image/jpeg', ...size };
}

/**
 * Gives an uploaded photo its small copies and shows it. Doing it again changes nothing. Undefined
 * when the album does not have this photo.
 */
export async function finishPhoto(
	db: Db,
	slugOrId: string,
	photoId: string,
	{ takenAt, exif, width, height, ...copies }: Copies,
	userId: string
) {
	const thumb = copy(copies.thumb, thumbSide);
	const preview = copy(copies.preview, previewSide);
	const albumId = await findAlbumId(db, slugOrId, true);
	if (!albumId) return;
	const find = async () => {
		const [found] = await db
			.select({
				id: photo.id,
				status: photo.status,
				ref: photo.storageRef,
				takenAt: photo.takenAt,
				thumbUrl: file.url
			})
			.from(albumPhoto)
			.innerJoin(photo, eq(photo.id, albumPhoto.photoId))
			.leftJoin(file, eq(file.id, photo.thumbFileId))
			.where(and(eq(albumPhoto.albumId, albumId), eq(albumPhoto.photoId, photoId)));
		return found;
	};

	const found = await find();
	if (!found) return;
	if (found.status !== 'ready') {
		if (found.status !== 'uploading' || !found.ref) throw new NoOriginal();
		const bucket = getEnv().FILES;
		const files = await Promise.all([
			storePicture(bucket, 'photo_thumb', thumb, userId),
			storePicture(bucket, 'photo_preview', preview, userId)
		]);
		const drop = () => bucket.delete(files.map(({ key }) => key));
		const waiting = and(eq(photo.id, photoId), eq(photo.status, 'uploading'));
		try {
			const [, , finished] = await db.batch([
				db.insert(file).values(files[0]),
				db.insert(file).values(files[1]),
				db
					.update(photo)
					.set({
						status: 'ready',
						thumbFileId: files[0].id,
						previewFileId: files[1].id,
						width,
						height,
						takenAt,
						exif: exif && Object.keys(exif).length ? exif : null
					})
					.where(waiting)
					.returning({ id: photo.id }),
				...(takenAt
					? [db.update(albumPhoto).set({ takenAt }).where(eq(albumPhoto.photoId, photoId))]
					: [])
			]);
			// Sent twice at once, or deleted in the meantime.
			if (!finished.length) {
				await db.batch([
					db.delete(file).where(eq(file.id, files[0].id)),
					db.delete(file).where(eq(file.id, files[1].id))
				]);
				await drop();
			}
		} catch (error) {
			await drop();
			throw error;
		}
		await fillCover(db, albumId);
	}
	const finished = await find();
	return (
		finished && {
			id: finished.id,
			thumbUrl: finished.thumbUrl,
			takenAt: finished.takenAt.toISOString()
		}
	);
}

/**
 * A JPEG of an uploaded photo that the uploader's browser cannot open, for making the small copies
 * from. A photo that will never have one is taken out of the album again. Follow it with `cleanUp`.
 * Undefined when the album does not have this photo.
 */
export async function convertPhoto(db: Db, slugOrId: string, photoId: string) {
	const albumId = await findAlbumId(db, slugOrId, true);
	if (!albumId) return;
	const [found] = await db
		.select({
			status: photo.status,
			ref: photo.storageRef,
			type: photo.mimeType,
			storage: {
				provider: storageConnection.provider,
				accountId: storageConnection.accountId,
				credentials: storageConnection.credentials
			}
		})
		.from(albumPhoto)
		.innerJoin(photo, eq(photo.id, albumPhoto.photoId))
		.innerJoin(storageConnection, eq(storageConnection.id, photo.storageConnectionId))
		.where(and(eq(albumPhoto.albumId, albumId), eq(albumPhoto.photoId, photoId)));
	if (!found) return;
	// Browsers open the other types themselves, and a finished photo has its copies.
	if (!convertible.includes(found.type) || found.status === 'ready') throw new NotConvertible();
	if (found.status !== 'uploading' || !found.ref) throw new NoOriginal();
	try {
		return await toJpeg(await openStorage(found.storage).read(found.ref));
	} catch (error) {
		console.error(`Photo ${photoId} was not converted`, error);
		const problem = error instanceof ConvertError ? error.problem : 'failed';
		if (problem === 'failed') throw new ConvertFailed();
		await removePhotos(db, albumId, [photoId]);
		throw problem === 'limit' ? new ConvertLimit() : new NotConvertible();
	}
}
