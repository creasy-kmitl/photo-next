import { and, asc, desc, eq, ne, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { HTTPError } from 'elysia';
import { findAlbumId, listPhotosById, withoutAlbum } from '../album';
import type { createDb } from '../db';
import { album, albumPhoto, faceSearchCount, file, photo } from '../db/schema';
import { findPerson } from './match';
import type { AlbumFaces } from './pack';
import { canSearchFaces, readFaces } from './store';

type Db = ReturnType<typeof createDb>;

export class TooManySearches extends HTTPError.id('too-many-searches', 429) {}

/** A hidden album never has the search, not even for staff. */
const searchable = and(album.faceSearch, ne(album.visibility, 'hide'));
/** The ones that a search of all albums looks in. Unlisted ones are for people with the link. */
const listed = and(album.faceSearch, eq(album.visibility, 'publish'));

const cover = alias(file, 'cover');

/** The albums that a search of all albums looks in: how many there are, and the covers of some. */
export async function listFaceAlbums(db: Db) {
	if (!canSearchFaces()) return { total: 0, covers: [] };
	const albums = await db
		.select({ coverUrl: cover.url })
		.from(album)
		.leftJoin(cover, eq(cover.id, album.thumbnailFileId))
		.where(listed)
		.orderBy(desc(album.eventDate), desc(album.id));
	const covers = albums.flatMap(({ coverUrl }) => coverUrl ?? []).slice(0, 6);
	return { total: albums.length, covers };
}

/** The ID of an album in which people can search. Undefined for every other one. */
async function findSearchable(db: Db, slugOrId: string) {
	const albumId = canSearchFaces() ? await findAlbumId(db, slugOrId, false) : undefined;
	if (!albumId) return;
	const [found] = await db
		.select({ id: album.id })
		.from(album)
		.where(and(eq(album.id, albumId), searchable));
	return found?.id;
}

/** Where the faces in a photo are. Undefined when people cannot search in this album by face. */
export async function listFaces(db: Db, slugOrId: string, photoId: string) {
	const albumId = await findSearchable(db, slugOrId);
	if (!albumId) return;
	const [found] = await db
		.select({ id: photo.id })
		.from(albumPhoto)
		.innerJoin(photo, eq(photo.id, albumPhoto.photoId))
		.where(
			and(
				eq(albumPhoto.albumId, albumId),
				eq(albumPhoto.photoId, photoId),
				eq(photo.status, 'ready')
			)
		);
	if (!found) return;
	const faces = (await readFaces(albumId)).get(photoId) ?? [];
	return { faces: faces.map(({ x, y, width, height }) => ({ x, y, width, height })) };
}

const hour = 60 * 60 * 1000;
/** Plenty for finding oneself and one's friends, and far too few to follow everyone. */
export const mostSearches = 60;

/** Counts a search. Only how many there were, never for whom. */
async function countSearch(db: Db, userId: string) {
	const now = Date.now();
	const old = sql`${faceSearchCount.since} <= ${now - hour}`;
	const [{ count }] = await db
		.insert(faceSearchCount)
		.values({ userId, since: new Date(now), count: 1 })
		.onConflictDoUpdate({
			target: faceSearchCount.userId,
			set: {
				count: sql`case when ${old} then 1 else ${faceSearchCount.count} + 1 end`,
				since: sql`case when ${old} then ${now} else ${faceSearchCount.since} end`
			}
		})
		.returning({ count: faceSearchCount.count });
	if (count > mostSearches) throw new TooManySearches();
}

/** Whom to look for: a face that was just read, or one in a photo of the album. */
export type Wanted = { vector: Int8Array } | { photo: string; face: number };

/**
 * The photos with this person, by album, the latest event first. In one album, or in all of them.
 * Undefined when people cannot search in this album by face, or when there is no such face in it.
 */
export async function searchFaces(
	db: Db,
	wanted: Wanted,
	slugOrId: string | undefined,
	userId: string
) {
	const only = slugOrId === undefined ? undefined : await findSearchable(db, slugOrId);
	if (slugOrId !== undefined && !only) return;
	await countSearch(db, userId);
	const albums = canSearchFaces()
		? await db
				.select({
					id: album.id,
					slug: album.slug,
					name: album.name,
					nameEn: album.nameEn,
					date: album.eventDate
				})
				.from(album)
				.where(only ? eq(album.id, only) : listed)
				.orderBy(desc(album.eventDate), asc(album.name))
		: [];
	const faces: AlbumFaces[] = [];
	// A few at a time, because each is there twice while it is being unlocked.
	for (let at = 0; at < albums.length; at += 4)
		faces.push(...(await Promise.all(albums.slice(at, at + 4).map(({ id }) => readFaces(id)))));
	const vector =
		'vector' in wanted ? wanted.vector : faces[0]?.get(wanted.photo)?.[wanted.face]?.vector;
	if (!vector) return;
	const found = findPerson(vector, faces);
	const photos = await listPhotosById(
		db,
		albums.map(({ id }, place) => ({ albumId: id, photoIds: found[place] })),
		userId
	);
	return {
		albums: albums.flatMap(({ id, ...album }) => {
			const own = photos.filter(({ albumId }) => albumId === id);
			return own.length ? { ...album, photos: own.map(withoutAlbum) } : [];
		})
	};
}
