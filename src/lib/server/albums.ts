import { and, asc, count, desc, eq, exists, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import type { AlbumSort } from '../album-sort';
import { canSeeHidden } from './access';
import { lookedAfterBy, type Person } from './album-access';
import type { createDb } from './db';
import { album, albumPhoto, albumTag, category, file, photo, tag } from './db/schema';

type Db = ReturnType<typeof createDb>;

type AlbumFilter = {
	q?: string;
	category?: string;
	year?: number;
	sort?: AlbumSort;
	page?: number;
	limit?: number;
};

const cover = alias(file, 'cover');
const logo = alias(file, 'logo');

/** The only albums that lists and search may show. Unlisted ones are for people with the link. */
const listed = eq(album.visibility, 'publish');

/** An album without an event date is placed by the day it was made, in Thai time. */
const day = sql<string>`coalesce(${album.eventDate}, date(${album.createdAt} / 1000, 'unixepoch', '+7 hours'))`;

/** The year an album was posted, in Thai time. Goes by the day it was made if that was not kept. */
const year = sql<number>`cast(strftime('%Y', coalesce(${album.publishedAt}, ${album.createdAt}) / 1000, 'unixepoch', '+7 hours') as integer)`;

const photos = sql<number>`(
	select count(*) from ${albumPhoto}
	inner join ${photo} on ${photo.id} = ${albumPhoto.photoId}
	where ${albumPhoto.albumId} = ${album.id} and ${photo.status} = 'ready'
)`;

const searchText = sql`lower(concat_ws(' ', 
	${album.name}, ${album.nameEn}, ${album.slug}, ${album.description}, ${album.descriptionEn},
	${category.name}, ${category.nameEn}, (
	select group_concat(concat_ws(' ', ${tag.name}, ${tag.nameEn}), ' ') from ${albumTag}
	inner join ${tag} on ${tag.id} = ${albumTag.tagId}
	where ${albumTag.albumId} = ${album.id}
)))`;

/** An album must have every word. */
const hasWords = (q: string) =>
	q
		.toLowerCase()
		.split(/\s+/)
		.filter(Boolean)
		// Not LIKE: D1 limits its pattern to 50 bytes, which is only 16 Thai letters.
		.map((word) => sql`instr(${searchText}, ${word}) > 0`);

// The ID settles ties, so that no album shows up on two pages.
const orders = {
	newest: [desc(day), desc(album.id)],
	oldest: [asc(day), asc(album.id)],
	photos: [desc(photos), desc(day), desc(album.id)]
} satisfies Record<AlbumSort, unknown>;

/** One page of published albums. */
export async function listAlbums(db: Db, filter: AlbumFilter) {
	const { q = '', sort = 'newest', page = 1, limit = 12 } = filter;
	const matches = and(
		listed,
		filter.category ? eq(category.slug, filter.category) : undefined,
		filter.year ? eq(year, filter.year) : undefined,
		...hasWords(q)
	);

	const [albums, [{ total }]] = await Promise.all([
		db
			.select({
				slug: album.slug,
				name: album.name,
				nameEn: album.nameEn,
				description: album.description,
				descriptionEn: album.descriptionEn,
				date: album.eventDate,
				photos,
				coverUrl: cover.url,
				coverBlurUrl: cover.blur,
				logoUrl: logo.url
			})
			.from(album)
			.leftJoin(category, eq(category.id, album.categoryId))
			.leftJoin(cover, eq(cover.id, album.thumbnailFileId))
			.leftJoin(logo, eq(logo.id, album.logoFileId))
			.where(matches)
			.orderBy(...orders[sort])
			.limit(limit)
			.offset((page - 1) * limit),
		db
			.select({ total: count() })
			.from(album)
			.leftJoin(category, eq(category.id, album.categoryId))
			.where(matches)
	]);
	return { albums, total, pages: Math.ceil(total / limit) };
}

/**
 * One page of the albums for the studio, hidden ones too, the one that was made last first. Staff get
 * every album, and other people those they look after.
 */
export async function listStudioAlbums(
	db: Db,
	viewer: Person,
	{ q = '', page = 1, limit = 30 }: AlbumFilter
) {
	const matches = and(canSeeHidden(viewer) ? undefined : lookedAfterBy(db, viewer), ...hasWords(q));
	const [albums, [{ total }]] = await Promise.all([
		db
			.select({
				id: album.id,
				name: album.name,
				nameEn: album.nameEn,
				date: album.eventDate,
				visibility: album.visibility,
				photos,
				coverUrl: cover.url
			})
			.from(album)
			.leftJoin(category, eq(category.id, album.categoryId))
			.leftJoin(cover, eq(cover.id, album.thumbnailFileId))
			.where(matches)
			.orderBy(desc(album.createdAt), desc(album.id))
			.limit(limit)
			.offset((page - 1) * limit),
		db
			.select({ total: count() })
			.from(album)
			.leftJoin(category, eq(category.id, album.categoryId))
			.where(matches)
	]);
	return { albums, total, pages: Math.ceil(total / limit) };
}

/** Every published album, with when it or its photos last changed. */
export const listForSitemap = (db: Db) =>
	db
		.select({
			slug: album.slug,
			changedAt: sql`max(${album.updatedAt}, coalesce((
				select max(${albumPhoto.createdAt}) from ${albumPhoto}
				where ${albumPhoto.albumId} = ${album.id}
			), 0))`.mapWith(album.updatedAt)
		})
		.from(album)
		.where(listed)
		.orderBy(...orders.newest)
		// A sitemap takes 50,000 addresses, and the home page is one.
		.limit(49_999);

/** Years in which a published album was posted, latest first. */
export async function listYears(db: Db) {
	const rows = await db.selectDistinct({ year }).from(album).where(listed).orderBy(desc(year));
	return rows.map((row) => row.year);
}

/** Every category, for choosing one. */
export const listAllCategories = (db: Db) =>
	db
		.select({ slug: category.slug, name: category.name, nameEn: category.nameEn })
		.from(category)
		.orderBy(asc(category.position), asc(category.name));

/** Categories with a published album. The others would lead to an empty page. */
export const listCategories = (db: Db) =>
	db
		.select({ slug: category.slug, name: category.name, nameEn: category.nameEn })
		.from(category)
		.where(
			exists(
				db
					.select({ id: album.id })
					.from(album)
					.where(and(listed, eq(album.categoryId, category.id)))
			)
		)
		.orderBy(asc(category.position), asc(category.name));
