// What the studio shows. All of it is only for staff and the people who look after the album, because
// it includes hidden albums.
import { and, asc, count, eq, exists, notExists, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import type { PhotoSort } from '../photo-sort';
import { mayIn, type AlbumPart } from './access';
import type { Person } from './album-access';
import { besidePhoto, findAlbumId, photoOrder } from './album';
import type { createDb } from './db';
import {
	album,
	albumPhoto,
	albumTag,
	category,
	file,
	photo,
	photoSection,
	section,
	storageConnection,
	tag
} from './db/schema';
import { canSearchFaces } from './faces/store';

type Db = ReturnType<typeof createDb>;

const cover = alias(file, 'cover');
const logo = alias(file, 'logo');
const ready = eq(photo.status, 'ready');

const inAnySection = (db: Db) =>
	db
		.select({ id: photoSection.photoId })
		.from(photoSection)
		.where(
			and(
				eq(photoSection.albumId, albumPhoto.albumId),
				eq(photoSection.photoId, albumPhoto.photoId)
			)
		);

/**
 * Everything about an album that can be changed, and what this viewer may change. `part`: what they
 * are to the album. Undefined when it does not exist.
 */
export async function getStudioAlbum(db: Db, slugOrId: string, viewer: Person, part: AlbumPart) {
	const id = await findAlbumId(db, slugOrId, true);
	if (!id) return;
	const photosWhere = (condition?: ReturnType<typeof exists>) =>
		db
			.select({ photos: count() })
			.from(albumPhoto)
			.innerJoin(photo, eq(photo.id, albumPhoto.photoId))
			.where(and(eq(albumPhoto.albumId, id), ready, condition));
	const [[found], [{ photos }], [{ photos: unsorted }], tags, sections] = await Promise.all([
		db
			.select({
				id: album.id,
				slug: album.slug,
				name: album.name,
				nameEn: album.nameEn,
				description: album.description,
				descriptionEn: album.descriptionEn,
				date: album.eventDate,
				category: category.slug,
				visibility: album.visibility,
				faceSearch: album.faceSearch,
				coverUrl: cover.url,
				logoUrl: logo.url,
				storage: storageConnection.status,
				storageOwner: storageConnection.userId
			})
			.from(album)
			.innerJoin(storageConnection, eq(storageConnection.id, album.storageConnectionId))
			.leftJoin(category, eq(category.id, album.categoryId))
			.leftJoin(cover, eq(cover.id, album.thumbnailFileId))
			.leftJoin(logo, eq(logo.id, album.logoFileId))
			.where(eq(album.id, id)),
		photosWhere(),
		photosWhere(notExists(inAnySection(db))),
		db
			.select({ name: tag.name })
			.from(albumTag)
			.innerJoin(tag, eq(tag.id, albumTag.tagId))
			.where(eq(albumTag.albumId, id))
			.orderBy(asc(tag.name)),
		db
			.select({
				slug: section.slug,
				name: section.name,
				nameEn: section.nameEn,
				photos: count(photo.id)
			})
			.from(section)
			.leftJoin(photoSection, eq(photoSection.sectionId, section.id))
			.leftJoin(photo, and(eq(photo.id, photoSection.photoId), ready))
			.where(eq(section.albumId, id))
			.groupBy(section.id)
			.orderBy(asc(section.position), asc(section.name))
	]);
	if (!found) return;
	const { storageOwner, ...rest } = found;
	const ownStorage = storageOwner === viewer.id;
	// Null where this site has no face search at all.
	const faceSearch = canSearchFaces() ? rest.faceSearch : null;
	return {
		...rest,
		faceSearch,
		ownStorage,
		canEdit: mayIn(viewer, part, 'albums:write'),
		canManage: mayIn(viewer, part, 'albums:manage'),
		canOpenFaces: mayIn(viewer, part, 'albums:open_faces'),
		isHelper: part === 'helper',
		photos,
		unsorted,
		tags: tags.map(({ name }) => name),
		sections
	};
}

type PhotoFilter = {
	section?: string;
	/** Only the photos that are in no section. */
	unsorted?: boolean;
	sort?: PhotoSort;
	/** The `next` of the page before, which had the same `sort`. */
	after?: string;
	limit?: number;
	/** The person who may delete only what they added. Left out for someone who may delete all. */
	onlyOf?: string;
};

/**
 * Photos of an album, the newest first by default, with the sections they are in. Goes on from a
 * photo and not from a number, because photos come and go while people work on the album.
 * Undefined when there is no such album.
 */
export async function listStudioPhotos(
	db: Db,
	slugOrId: string,
	{ section: slug, unsorted, sort, after, limit = 60, onlyOf }: PhotoFilter
) {
	const id = await findAlbumId(db, slugOrId, true);
	if (!id) return;
	const matches = and(
		eq(albumPhoto.albumId, id),
		ready,
		slug
			? exists(
					db
						.select({ id: section.id })
						.from(photoSection)
						.innerJoin(section, eq(section.id, photoSection.sectionId))
						.where(
							and(
								eq(photoSection.albumId, albumPhoto.albumId),
								eq(photoSection.photoId, albumPhoto.photoId),
								eq(section.slug, slug)
							)
						)
				)
			: undefined,
		unsorted ? notExists(inAnySection(db)) : undefined
	);
	const [, time, photoId] = /^(-?\d+)_(.+)$/.exec(after ?? '') ?? [];
	const [photos, [{ total }]] = await Promise.all([
		db
			.select({
				id: photo.id,
				name: photo.fileName,
				thumbUrl: file.url,
				takenAt: albumPhoto.takenAt,
				canDelete: (onlyOf === undefined
					? sql<boolean>`1`
					: sql<boolean>`${eq(albumPhoto.addedBy, onlyOf)}`
				).mapWith(Boolean),
				sections: sql<string>`(
					select json_group_array(${section.slug}) from ${photoSection}
					inner join ${section} on ${section.id} = ${photoSection.sectionId}
					where ${photoSection.albumId} = ${albumPhoto.albumId}
					and ${photoSection.photoId} = ${albumPhoto.photoId}
				)`.mapWith((slugs: string) => JSON.parse(slugs) as string[])
			})
			.from(albumPhoto)
			.innerJoin(photo, eq(photo.id, albumPhoto.photoId))
			.leftJoin(file, eq(file.id, photo.thumbFileId))
			.where(
				and(
					matches,
					photoId ? besidePhoto('after', { takenAt: Number(time), id: photoId }, sort) : undefined
				)
			)
			.orderBy(...photoOrder(sort))
			.limit(limit + 1),
		db
			.select({ total: count() })
			.from(albumPhoto)
			.innerJoin(photo, eq(photo.id, albumPhoto.photoId))
			.where(matches)
	]);
	const page = photos.slice(0, limit);
	const last = photos.length > limit ? page.at(-1) : undefined;
	return {
		photos: page.map(({ takenAt, ...photo }) => ({ ...photo, takenAt: takenAt.toISOString() })),
		next: last ? `${last.takenAt.getTime()}_${last.id}` : null,
		total
	};
}
