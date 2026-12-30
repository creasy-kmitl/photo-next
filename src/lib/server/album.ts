import { and, asc, count, desc, eq, exists, inArray, ne, or, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import type { PhotoSort } from '../photo-sort';
import { lookedAfterBy, type Person } from './album-access';
import type { createDb } from './db';
import {
	album,
	albumPhoto,
	albumTag,
	category,
	earlierSlug,
	favorite,
	file,
	photo,
	photoSection,
	section,
	storageConnection,
	tag,
	user
} from './db/schema';
import { getEnv } from './env';
import { storageColumns } from './storage/columns';

type Db = ReturnType<typeof createDb>;

/** How the photos of an album are sorted. Where the time is the same, the ID decides. */
export const photoOrder = (sort: PhotoSort = 'newest') =>
	[albumPhoto.takenAt, albumPhoto.photoId].map(sort === 'newest' ? desc : asc);
/** The photos that this order has before or after one of them. */
export function besidePhoto(
	side: 'before' | 'after',
	{ takenAt, id }: { takenAt: number; id: string },
	sort: PhotoSort = 'newest'
) {
	const earlier = (side === 'before') === (sort === 'oldest');
	return sql`(${albumPhoto.takenAt}, ${albumPhoto.photoId}) ${sql.raw(earlier ? '<' : '>')} (${takenAt}, ${id})`;
}

const cover = alias(file, 'cover');
const logo = alias(file, 'logo');
const thumb = alias(file, 'thumb');
const preview = alias(file, 'preview');

const ready = eq(photo.status, 'ready');

/** Which hidden albums a viewer sees: all, none, or those that this person looks after. */
export type SeeHidden = boolean | Person;

/** Leaves out hidden albums, unless the viewer may see them. Unlisted ones stay. */
function visible(db: Db, seeHidden: SeeHidden) {
	if (seeHidden === true) return;
	const open = ne(album.visibility, 'hide');
	return seeHidden ? or(open, lookedAfterBy(db, seeHidden)) : open;
}

/**
 * The album with this slug, or else with this ID, or else the one that had this slug before. A slug
 * wins, because people can choose it.
 */
export async function findAlbumId(db: Db, slugOrId: string, seeHidden: SeeHidden) {
	const had = db
		.select({ id: earlierSlug.albumId })
		.from(earlierSlug)
		.where(eq(earlierSlug.slug, slugOrId));
	const [found] = await db
		.select({ id: album.id })
		.from(album)
		.where(
			and(
				or(eq(album.slug, slugOrId), eq(album.id, slugOrId), inArray(album.id, had)),
				visible(db, seeHidden)
			)
		)
		.orderBy(sql`${album.slug} = ${slugOrId} desc`, sql`${album.id} = ${slugOrId} desc`)
		.limit(1);
	return found?.id;
}

/** Whether this person has the photo as a favorite. Never, for someone who is not logged in. */
const isFavorite = (db: Db, viewerId = '') =>
	exists(
		db
			.select({ id: favorite.photoId })
			.from(favorite)
			.where(and(eq(favorite.photoId, photo.id), eq(favorite.userId, viewerId)))
	);

/** One album without its photos. Undefined when it does not exist, or not for this viewer. */
export async function getAlbum(db: Db, slugOrId: string, seeHidden: SeeHidden, viewerId?: string) {
	const id = await findAlbumId(db, slugOrId, seeHidden);
	if (!id) return;
	// The small copy of the first photo in a section.
	const firstThumb = db
		.select({ url: thumb.url })
		.from(photoSection)
		.innerJoin(photo, eq(photo.id, photoSection.photoId))
		.innerJoin(thumb, eq(thumb.id, photo.thumbFileId))
		.where(and(eq(photoSection.sectionId, section.id), ready))
		.orderBy(asc(photo.takenAt), asc(photo.id))
		.limit(1);
	const [[found], [counts], tags, sections] = await Promise.all([
		db
			.select({
				id: album.id,
				slug: album.slug,
				name: album.name,
				nameEn: album.nameEn,
				description: album.description,
				descriptionEn: album.descriptionEn,
				date: album.eventDate,
				coverUrl: cover.url,
				logoUrl: logo.url,
				hidden: eq(album.visibility, 'hide').mapWith(Boolean),
				listed: eq(album.visibility, 'publish').mapWith(Boolean),
				faceSearch: album.faceSearch,
				canEdit: (typeof seeHidden === 'boolean'
					? sql<boolean>`${sql.raw(seeHidden ? '1' : '0')}`
					: sql<boolean>`${lookedAfterBy(db, seeHidden)}`
				).mapWith(Boolean),
				category: { slug: category.slug, name: category.name, nameEn: category.nameEn }
			})
			.from(album)
			.leftJoin(category, eq(category.id, album.categoryId))
			.leftJoin(cover, eq(cover.id, album.thumbnailFileId))
			.leftJoin(logo, eq(logo.id, album.logoFileId))
			.where(eq(album.id, id)),
		db
			.select({
				photos: count(),
				favorites: sql<number>`count(case when ${isFavorite(db, viewerId)} then 1 end)`
			})
			.from(albumPhoto)
			.innerJoin(photo, eq(photo.id, albumPhoto.photoId))
			.where(and(eq(albumPhoto.albumId, id), ready)),
		db
			.select({ slug: tag.slug, name: tag.name, nameEn: tag.nameEn })
			.from(albumTag)
			.innerJoin(tag, eq(tag.id, albumTag.tagId))
			.where(eq(albumTag.albumId, id))
			.orderBy(asc(tag.name)),
		// The joins leave out sections without a photo to show.
		db
			.select({
				slug: section.slug,
				name: section.name,
				nameEn: section.nameEn,
				photos: count(),
				thumbUrl: sql<string | null>`(${firstThumb})`
			})
			.from(section)
			.innerJoin(photoSection, eq(photoSection.sectionId, section.id))
			.innerJoin(photo, eq(photo.id, photoSection.photoId))
			.where(and(eq(section.albumId, id), ready))
			.groupBy(section.id)
			.orderBy(asc(section.position), asc(section.name))
	]);
	return (
		found && {
			...found,
			...counts,
			// Never in a hidden album, as in `faces/search.ts`.
			faceSearch: found.faceSearch && !found.hidden && Boolean(getEnv().FACE_KEY),
			tags,
			sections
		}
	);
}

/** What a list of photos shows of each. */
const selectPhotos = (db: Db, viewerId?: string) =>
	db
		.select({
			albumId: albumPhoto.albumId,
			id: photo.id,
			width: photo.width,
			height: photo.height,
			thumbUrl: thumb.url,
			previewUrl: preview.url,
			blurUrl: thumb.blur,
			showCredit: user.showCredit,
			name: user.name,
			avatarUrl: user.image,
			favorite: isFavorite(db, viewerId).mapWith(Boolean)
		})
		.from(albumPhoto)
		.innerJoin(photo, eq(photo.id, albumPhoto.photoId))
		.innerJoin(user, eq(user.id, photo.uploadedBy))
		.leftJoin(thumb, eq(thumb.id, photo.thumbFileId))
		.leftJoin(preview, eq(preview.id, photo.previewFileId));

type Credit = { showCredit: boolean; name: string; avatarUrl: string | null };
/** Someone who does not want to be shown is not named. */
const toListed = <T extends Credit>({ showCredit, name, avatarUrl, ...photo }: T) => ({
	...photo,
	uploader: showCredit ? { name, avatarUrl } : null
});

export function withoutAlbum<T extends { albumId: string }>({ albumId, ...photo }: T) {
	void albumId;
	return photo;
}

type PhotoFilter = {
	section?: string;
	/** Only the viewer's favorites. */
	favorites?: boolean;
	sort?: PhotoSort;
	photo?: string;
	page?: number;
	limit?: number;
};

/**
 * One page of an album's photos, the newest first unless `sort` says otherwise. With `photo`, the page that photo is on.
 * Undefined when the album or that photo is not there for this viewer.
 */
export async function listPhotos(
	db: Db,
	slugOrId: string,
	seeHidden: SeeHidden,
	{ section: sectionSlug, favorites, sort, photo: photoId, page = 1, limit = 60 }: PhotoFilter,
	viewerId?: string
) {
	const id = await findAlbumId(db, slugOrId, seeHidden);
	if (!id) return;
	const matches = and(
		eq(albumPhoto.albumId, id),
		ready,
		sectionSlug
			? exists(
					db
						.select({ id: section.id })
						.from(photoSection)
						.innerJoin(section, eq(section.id, photoSection.sectionId))
						.where(
							and(
								eq(photoSection.albumId, albumPhoto.albumId),
								eq(photoSection.photoId, albumPhoto.photoId),
								eq(section.slug, sectionSlug)
							)
						)
				)
			: undefined,
		favorites ? isFavorite(db, viewerId) : undefined
	);
	const countWhere = async (condition?: SQL) => {
		const [{ total }] = await db
			.select({ total: count() })
			.from(albumPhoto)
			.innerJoin(photo, eq(photo.id, albumPhoto.photoId))
			.where(and(matches, condition));
		return total;
	};

	if (photoId) {
		const [target] = await db
			.select({ takenAt: albumPhoto.takenAt })
			.from(albumPhoto)
			.innerJoin(photo, eq(photo.id, albumPhoto.photoId))
			.where(and(matches, eq(albumPhoto.photoId, photoId)));
		if (!target) return;
		const place = { takenAt: target.takenAt.getTime(), id: photoId };
		const before = await countWhere(besidePhoto('before', place, sort));
		page = Math.floor(before / limit) + 1;
	}

	const [photos, total] = await Promise.all([
		selectPhotos(db, viewerId)
			.where(matches)
			.orderBy(...photoOrder(sort))
			.limit(limit)
			.offset((page - 1) * limit),
		countWhere()
	]);
	return {
		photos: photos.map((photo) => toListed(withoutAlbum(photo))),
		page,
		total,
		pages: Math.ceil(total / limit)
	};
}

/**
 * These photos of these albums, the newest first. Leaves out what is not in its album any more, or
 * not ready.
 */
export async function listPhotosById(
	db: Db,
	albums: { albumId: string; photoIds: string[] }[],
	viewerId?: string
) {
	const pairs = albums.flatMap(({ albumId, photoIds }) => photoIds.map((id) => [albumId, id]));
	if (!pairs.length) return [];
	// One value, because D1 takes at most 100 in a query.
	const wanted = sql`(select value ->> 0, value ->> 1 from json_each(${JSON.stringify(pairs)}))`;
	const photos = await selectPhotos(db, viewerId)
		.where(and(ready, sql`(${albumPhoto.albumId}, ${albumPhoto.photoId}) in ${wanted}`))
		.orderBy(...photoOrder());
	return photos.map(({ albumId, ...photo }) => ({ albumId, ...toListed(photo) }));
}

/** Photos in at least one album that this viewer may see. */
const visiblePhoto = (db: Db, id: string, seeHidden: SeeHidden) =>
	and(
		eq(photo.id, id),
		ready,
		exists(
			db
				.select({ id: album.id })
				.from(albumPhoto)
				.innerJoin(album, eq(album.id, albumPhoto.albumId))
				.where(and(eq(albumPhoto.photoId, photo.id), visible(db, seeHidden)))
		)
	);

/** Everything about one photo. Undefined when it does not exist, or not for this viewer. */
export async function getPhoto(db: Db, id: string, seeHidden: SeeHidden) {
	const [found] = await db
		.select({
			id: photo.id,
			fileName: photo.fileName,
			size: photo.size,
			width: photo.width,
			height: photo.height,
			takenAt: photo.takenAt,
			exif: photo.exif,
			showCredit: user.showCredit,
			name: user.name,
			username: user.username,
			avatarUrl: user.image
		})
		.from(photo)
		.innerJoin(user, eq(user.id, photo.uploadedBy))
		.where(visiblePhoto(db, id, seeHidden));
	if (!found) return;
	const { exif, showCredit, name, username, avatarUrl, takenAt, ...rest } = found;
	const { latitude, longitude, ...camera } = exif ?? {};
	return {
		...rest,
		takenAt: takenAt.toISOString(),
		camera,
		location: latitude === undefined || longitude === undefined ? null : { latitude, longitude },
		uploader: showCredit ? { name, username, avatarUrl } : null
	};
}

/** The small copies of a photo that everyone may see. */
export async function getCopies(db: Db, id: string) {
	const [found] = await db
		.select({ thumbUrl: thumb.url, previewUrl: preview.url })
		.from(photo)
		.leftJoin(thumb, eq(thumb.id, photo.thumbFileId))
		.leftJoin(preview, eq(preview.id, photo.previewFileId))
		.where(visiblePhoto(db, id, false));
	return found;
}

/** Where an original is kept, and what it is called. */
const original = {
	fileName: photo.fileName,
	mimeType: photo.mimeType,
	size: photo.size,
	ref: photo.storageRef,
	storage: storageColumns
};

/** Where a photo's original is kept. Undefined when it does not exist, or not for this viewer. */
export async function getOriginal(db: Db, id: string, seeHidden: SeeHidden) {
	const [found] = await db
		.select(original)
		.from(photo)
		.innerJoin(storageConnection, eq(storageConnection.id, photo.storageConnectionId))
		.where(visiblePhoto(db, id, seeHidden));
	return found;
}

/**
 * The same for several photos of one album, with the album's names. Leaves out photos that are not
 * in it. Undefined when there is no such album, or not for this viewer, or none of the photos is.
 */
export async function getOriginals(db: Db, slugOrId: string, ids: string[], seeHidden: SeeHidden) {
	const albumId = await findAlbumId(db, slugOrId, seeHidden);
	if (!albumId) return;
	const found = await db
		.select({ ...original, album: { name: album.name, nameEn: album.nameEn } })
		.from(albumPhoto)
		.innerJoin(album, eq(album.id, albumPhoto.albumId))
		.innerJoin(photo, eq(photo.id, albumPhoto.photoId))
		.innerJoin(storageConnection, eq(storageConnection.id, photo.storageConnectionId))
		.where(
			and(
				eq(albumPhoto.albumId, albumId),
				// One value, because D1 takes at most 100 in a query.
				sql`${photo.id} in (select value from json_each(${JSON.stringify(ids)}))`,
				ready
			)
		)
		.orderBy(asc(photo.takenAt), asc(photo.id));
	return found.length ? { album: found[0].album, originals: found } : undefined;
}

/** Adds a photo to this person's favorites, or takes it out. Undefined when they cannot see it. */
export async function setFavorite(
	db: Db,
	photoId: string,
	seeHidden: SeeHidden,
	userId: string,
	wanted: boolean
) {
	const [found] = await db
		.select({ id: photo.id })
		.from(photo)
		.where(visiblePhoto(db, photoId, seeHidden));
	if (!found) return;
	if (wanted) await db.insert(favorite).values({ userId, photoId }).onConflictDoNothing();
	else
		await db
			.delete(favorite)
			.where(and(eq(favorite.userId, userId), eq(favorite.photoId, photoId)));
	return { favorite: wanted };
}
