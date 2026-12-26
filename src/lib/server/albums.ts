import { and, asc, desc, eq, exists, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import type { createDb } from './db';
import { album, albumPhoto, albumTag, category, file, photo, tag } from './db/schema';

type Db = ReturnType<typeof createDb>;

type AlbumFilter = { q?: string; category?: string; after?: string; limit?: number };

const cover = alias(file, 'cover');
const logo = alias(file, 'logo');

/** The only albums that lists and search may show. Unlisted ones are for people with the link. */
const listed = eq(album.visibility, 'publish');

/** An album without an event date is placed by the day it was made, in Thai time. */
const day = sql<string>`coalesce(${album.eventDate}, date(${album.createdAt} / 1000, 'unixepoch', '+7 hours'))`;

const photos = sql<number>`(
	select count(*) from ${albumPhoto}
	inner join ${photo} on ${photo.id} = ${albumPhoto.photoId}
	where ${albumPhoto.albumId} = ${album.id} and ${photo.status} = 'ready'
)`;

const searchText = sql`lower(concat_ws(' ', ${album.name}, ${album.slug}, ${album.description}, ${category.name}, (
	select group_concat(${tag.name}, ' ') from ${albumTag}
	inner join ${tag} on ${tag.id} = ${albumTag.tagId}
	where ${albumTag.albumId} = ${album.id}
)))`;

/** Published albums, newest first. */
export async function listAlbums(db: Db, filter: AlbumFilter) {
	const { q = '', after, limit = 12 } = filter;
	const words = q.toLowerCase().split(/\s+/).filter(Boolean);

	const rows = await db
		.select({
			id: album.id,
			day,
			slug: album.slug,
			name: album.name,
			description: album.description,
			date: album.eventDate,
			photos,
			coverUrl: cover.url,
			logoUrl: logo.url
		})
		.from(album)
		.leftJoin(category, eq(category.id, album.categoryId))
		.leftJoin(cover, eq(cover.id, album.thumbnailFileId))
		.leftJoin(logo, eq(logo.id, album.logoFileId))
		.where(
			and(
				listed,
				filter.category ? eq(category.slug, filter.category) : undefined,
				// Not LIKE: D1 limits its pattern to 50 bytes, which is only 16 Thai letters.
				...words.map((word) => sql`instr(${searchText}, ${word}) > 0`),
				after ? sql`(${day}, ${album.id}) < (${after.slice(0, 10)}, ${after.slice(11)})` : undefined
			)
		)
		.orderBy(desc(day), desc(album.id))
		// One more than asked for, to know whether there is a next page.
		.limit(limit + 1);

	const page = rows.slice(0, limit);
	const last = page.at(-1);
	return {
		albums: page.map(({ slug, name, description, date, photos, coverUrl, logoUrl }) => ({
			slug,
			name,
			description,
			date,
			photos,
			coverUrl,
			logoUrl
		})),
		next: last && rows.length > limit ? `${last.day}_${last.id}` : null
	};
}

/** Categories with a published album. The others would lead to an empty page. */
export const listCategories = (db: Db) =>
	db
		.select({ slug: category.slug, name: category.name })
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
