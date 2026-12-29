import { and, eq } from 'drizzle-orm';
import { HTTPError } from 'elysia';
import type { Face } from '../../faces/find';
import { findAlbumId } from '../album';
import type { createDb } from '../db';
import { album, albumPhoto, file, photo } from '../db/schema';
import { getEnv } from '../env';
import { lock, packFaces, unlock, unpackFaces, type AlbumFaces } from './pack';

type Db = ReturnType<typeof createDb>;

export class FaceSearchOff extends HTTPError.id('face-search-off', 409) {}

/** Without a key, a site has no face search at all. */
export const canSearchFaces = () => Boolean(getEnv().FACE_KEY);

const keyOf = (albumId: string) => `faces/${albumId}`;

async function openFaces(albumId: string) {
	const found = await getEnv().FACES.get(keyOf(albumId));
	if (!found) return;
	const locked = new Uint8Array(await found.arrayBuffer());
	try {
		const bytes = await unlock(getEnv().FACE_KEY, albumId, locked);
		return { faces: unpackFaces(bytes), etag: found.etag };
	} catch (error) {
		// Made with another key. As if nobody had looked yet, so that the studio does it again.
		console.error(`The faces of album ${albumId} cannot be read`, error);
		return { faces: new Map<string, Face[]>(), etag: found.etag };
	}
}

/** The faces of an album. Empty when nobody has looked for them yet. */
export const readFaces = async (albumId: string): Promise<AlbumFaces> =>
	(await openFaces(albumId))?.faces ?? new Map<string, Face[]>();

const deleteFaces = (albumId: string) => getEnv().FACES.delete(keyOf(albumId));

/** Deletes the faces of albums that are gone, or that people turned the search off for. */
export async function deleteOldFaces(db: Db) {
	let cursor: string | undefined;
	do {
		const listed = await getEnv().FACES.list({ prefix: keyOf(''), cursor });
		// Asked after the list, so that an album that was just turned on keeps what it gets now.
		const albums = await db.select({ id: album.id }).from(album).where(eq(album.faceSearch, true));
		const kept = new Set(albums.map(({ id }) => keyOf(id)));
		const old = listed.objects.flatMap(({ key }) => (kept.has(key) ? [] : key));
		if (old.length) await getEnv().FACES.delete(old);
		cursor = listed.truncated ? listed.cursor : undefined;
	} while (cursor);
}

const isOn = async (db: Db, albumId: string) => {
	const [found] = await db
		.select({ on: album.faceSearch })
		.from(album)
		.where(eq(album.id, albumId));
	return Boolean(found?.on);
};

const readyPhotos = (db: Db, albumId: string) =>
	db
		.select({ id: photo.id })
		.from(albumPhoto)
		.innerJoin(photo, eq(photo.id, albumPhoto.photoId))
		.where(and(eq(albumPhoto.albumId, albumId), eq(photo.status, 'ready')));

/**
 * Adds the faces of these photos to the album's file, and takes out those of photos that are not in
 * the album any more. Two people can do this at the same time: whoever is second starts again from
 * what the first one wrote. Returns whether the album has the search.
 */
async function writeFaces(db: Db, albumId: string, added: AlbumFaces) {
	for (let attempt = 0; attempt < 20; attempt++) {
		if (!(await isOn(db, albumId))) return false;
		const [before, photos] = await Promise.all([openFaces(albumId), readyPhotos(db, albumId)]);
		const faces: AlbumFaces = new Map();
		for (const { id } of photos) {
			const list = added.get(id) ?? before?.faces.get(id);
			if (list) faces.set(id, list);
		}
		if (!before && !faces.size) return true;
		const written = await getEnv().FACES.put(
			keyOf(albumId),
			await lock(getEnv().FACE_KEY, albumId, packFaces(faces)),
			{ onlyIf: before ? { etagMatches: before.etag } : { etagDoesNotMatch: '*' } }
		);
		if (written) {
			// It was turned off, or the album deleted, while this was on its way.
			if (await isOn(db, albumId)) return true;
			await deleteFaces(albumId);
			return false;
		}
		await new Promise((done) => setTimeout(done, 50 + Math.random() * 200));
	}
	throw new Error('Others kept writing the faces of this album');
}

/** Saves the faces that were found in photos. Undefined when there is no such album. */
export async function addFaces(db: Db, slugOrId: string, photos: { id: string; faces: Face[] }[]) {
	const albumId = await findAlbumId(db, slugOrId, true);
	if (!albumId) return;
	if (!canSearchFaces()) throw new FaceSearchOff();
	const added = new Map(photos.map(({ id, faces }) => [id, faces]));
	if (!(await writeFaces(db, albumId, added))) throw new FaceSearchOff();
	return { saved: photos.length };
}

/** After photos left an album. A search leaves them out by itself, also when this fails. */
export async function forgetPhotos(db: Db, slugOrId: string) {
	const albumId = await findAlbumId(db, slugOrId, true);
	if (!albumId || !canSearchFaces()) return;
	for (let attempt = 1; ; attempt++) {
		try {
			await writeFaces(db, albumId, new Map());
			return;
		} catch (error) {
			// The next change of the album's photos takes them out as well.
			if (attempt === 3) throw error;
			await new Promise((done) => setTimeout(done, attempt * 500));
		}
	}
}

/** How far the album is, and some photos that nobody has looked at yet. Undefined without the album. */
export async function facesToFind(db: Db, slugOrId: string, limit: number) {
	const albumId = await findAlbumId(db, slugOrId, true);
	if (!albumId) return;
	if (!canSearchFaces() || !(await isOn(db, albumId))) throw new FaceSearchOff();
	const [faces, photos] = await Promise.all([
		readFaces(albumId),
		db
			.select({ id: photo.id, url: file.url })
			.from(albumPhoto)
			.innerJoin(photo, eq(photo.id, albumPhoto.photoId))
			.innerJoin(file, eq(file.id, photo.previewFileId))
			.where(and(eq(albumPhoto.albumId, albumId), eq(photo.status, 'ready')))
	]);
	const waiting = photos.filter(({ id }) => !faces.has(id));
	return {
		total: photos.length,
		done: photos.length - waiting.length,
		waiting: waiting.slice(0, limit)
	};
}
