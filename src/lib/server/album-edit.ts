import { and, asc, eq, exists, inArray, ne, notExists, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { HTTPError } from 'elysia';
import { longestSlug, slugify } from '../slug';
import { findAlbumId } from './album';
import { AlbumLimit, albumLimit, albumsMade } from './album-limit';
import type { createDb } from './db';
import { album, albumPhoto, albumTag, category, earlierSlug, photo, tag, user } from './db/schema';
import { ownStorage, type StorageChoice } from './storage/connection';

type Db = ReturnType<typeof createDb>;

export type AlbumValues = {
	name: string;
	nameEn?: string | null;
	description?: string | null;
	descriptionEn?: string | null;
	slug?: string;
	/** YYYY-MM-DD */
	date?: string | null;
	/** Slug of the category. */
	category?: string | null;
	/** Names. One that does not exist yet is made. */
	tags?: string[];
	visibility?: 'hide' | 'unlist' | 'publish';
	/** Whether people can look for photos by a face. */
	faceSearch?: boolean;
	/** ID of a photo in the album, or `random` for any of them. */
	cover?: string;
};

export class SlugTaken extends HTTPError.id('slug-taken', 409) {}
export class NoStorage extends HTTPError.id('storage-needed', 409) {}
export class NoCategory extends HTTPError.id('no-such-category', 422) {}
export class NoCover extends HTTPError.id('no-such-photo', 422) {}

const randomSlug = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
const orNull = (text: string | null | undefined) =>
	text === undefined ? text : text?.trim() || null;

const other = alias(album, 'other');

/**
 * Another album has this slug. Its ID and the slugs that it had before count too, because links with
 * them must keep working.
 */
const taken = (db: Db, slug: string, id = '') =>
	db
		.select({ id: other.id })
		.from(other)
		.where(
			and(
				or(
					eq(other.slug, slug),
					eq(other.id, slug),
					inArray(
						other.id,
						db
							.select({ id: earlierSlug.albumId })
							.from(earlierSlug)
							.where(eq(earlierSlug.slug, slug))
					)
				),
				ne(other.id, id)
			)
		);

/** Whether an album may have this slug. `id` is the album that wants it, if there is one already. */
export const isSlugFree = async (db: Db, slug: string, id?: string) =>
	(await taken(db, slug, id).limit(1)).length === 0;

/** A free slug for an album with this name. Random when the name has no English letters. */
export async function suggestSlug(db: Db, name: string) {
	const base = slugify(name);
	if (!base) return randomSlug('album');
	for (let number = 1; number <= 20; number++) {
		const end = number === 1 ? '' : `-${number}`;
		const slug = base.slice(0, longestSlug - end.length).replace(/-$/, '') + end;
		if (await isSlugFree(db, slug)) return slug;
	}
	return randomSlug(base.slice(0, longestSlug - 9).replace(/-$/, ''));
}

async function categoryId(db: Db, slug: string | null | undefined) {
	if (!slug) return slug;
	const [found] = await db
		.select({ id: category.id })
		.from(category)
		.where(eq(category.slug, slug));
	if (!found) throw new NoCategory();
	return found.id;
}

/** Puts these tags on the album in place of the ones it has. */
async function setTags(db: Db, albumId: string, names: string[]) {
	// Small letters in the same way as SQLite, which only knows A to Z.
	const small = (name: string) => name.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
	const wanted = new Map<string, string>();
	for (const text of names) {
		const name = text.trim().replace(/\s+/g, ' ');
		if (name && !wanted.has(small(name))) wanted.set(small(name), name);
	}
	const find = () =>
		wanted.size
			? db
					.select({ id: tag.id, name: sql<string>`lower(${tag.name})` })
					.from(tag)
					.where(inArray(sql`lower(${tag.name})`, [...wanted.keys()]))
			: Promise.resolve([]);
	const known = new Set((await find()).map(({ name }) => name));
	for (const [key, name] of wanted) {
		if (known.has(key)) continue;
		const values = { id: crypto.randomUUID(), name };
		const [made] = await db
			.insert(tag)
			.values({ ...values, slug: slugify(name) || randomSlug('tag') })
			.onConflictDoNothing()
			.returning({ id: tag.id });
		// Two names can make the same slug, such as C and C++.
		if (!made) await db.insert(tag).values({ ...values, slug: randomSlug('tag') });
	}
	const tags = await find();
	const clear = db.delete(albumTag).where(eq(albumTag.albumId, albumId));
	if (!tags.length) return void (await clear);
	await db.batch([
		clear,
		db
			.insert(albumTag)
			.values(tags.map(({ id }) => ({ albumId, tagId: id })))
			.onConflictDoNothing()
	]);
}

/**
 * Makes an album that keeps its photos in this person's own storage. That never changes afterwards.
 * `limited`: whether this person may only have a certain number of albums.
 */
export async function createAlbum(
	db: Db,
	{ storage: provider, ...values }: AlbumValues & { storage: StorageChoice },
	userId: string,
	limited: boolean
) {
	const storage = await ownStorage(db, userId, provider);
	if (!storage) throw new NoStorage();
	const category = await categoryId(db, values.category);
	if (values.slug && !(await isSlugFree(db, values.slug))) throw new SlugTaken();
	const { visibility = 'hide' } = values;
	const id = crypto.randomUUID();
	const make = db
		.insert(album)
		.values({
			id,
			slug: values.slug ?? (await suggestSlug(db, values.name)),
			name: values.name.trim(),
			nameEn: orNull(values.nameEn),
			description: orNull(values.description),
			descriptionEn: orNull(values.descriptionEn),
			eventDate: values.date,
			categoryId: category,
			visibility,
			faceSearch: values.faceSearch,
			publishedAt: visibility === 'publish' ? new Date() : null,
			storageConnectionId: storage,
			createdBy: userId
		})
		.onConflictDoNothing({ target: album.slug })
		.returning({ id: album.id, slug: album.slug });
	// In one transaction, so that two albums at once cannot both take the last place.
	const [[made], tooMany] = await db.batch([
		make,
		db
			.delete(album)
			.where(
				and(
					eq(album.id, id),
					limited
						? exists(
								db
									.select({ id: user.id })
									.from(user)
									.where(and(eq(user.id, userId), sql`${albumsMade(db)} > ${albumLimit}`))
							)
						: sql`0`
				)
			)
			.returning({ id: album.id })
	]);
	if (tooMany.length) throw new AlbumLimit();
	if (!made) throw new SlugTaken();
	if (values.tags) await setTags(db, id, values.tags);
	return made;
}

/** The small copy of a photo in the album, for its cover. `random` takes another one than now, if there is one. */
async function coverId(db: Db, albumId: string, photoId: string) {
	const [found] = await db
		.select({ id: photo.thumbFileId })
		.from(albumPhoto)
		.innerJoin(photo, eq(photo.id, albumPhoto.photoId))
		.innerJoin(album, eq(album.id, albumPhoto.albumId))
		.where(
			and(
				eq(albumPhoto.albumId, albumId),
				eq(photo.status, 'ready'),
				sql`${photo.thumbFileId} is not null`,
				photoId === 'random' ? undefined : eq(photo.id, photoId)
			)
		)
		.orderBy(sql`${photo.thumbFileId} is ${album.thumbnailFileId}`, sql`random()`)
		.limit(1);
	return found?.id;
}

/** Changes what `values` has and leaves the rest. Undefined when there is no such album. */
export async function updateAlbum(db: Db, slugOrId: string, values: Partial<AlbumValues>) {
	const id = await findAlbumId(db, slugOrId, true);
	if (!id) return;
	const { slug, visibility, cover } = values;
	const thumbnailFileId = cover && (await coverId(db, id, cover));
	if (cover && !thumbnailFileId) throw new NoCover();
	const allowed = and(eq(album.id, id), slug ? notExists(taken(db, slug, id)) : undefined);
	const change = db
		.update(album)
		.set({
			name: values.name?.trim(),
			nameEn: orNull(values.nameEn),
			description: orNull(values.description),
			descriptionEn: orNull(values.descriptionEn),
			slug,
			eventDate: values.date,
			categoryId: await categoryId(db, values.category),
			visibility,
			faceSearch: values.faceSearch,
			// Only the first time counts. Hiding and publishing again keeps the year of the album.
			publishedAt:
				visibility === 'publish' ? sql`coalesce(${album.publishedAt}, ${Date.now()})` : undefined,
			thumbnailFileId,
			// Also when only the tags change, because there must be something to set.
			updatedAt: new Date()
		})
		.where(allowed)
		.returning({ id: album.id, slug: album.slug });
	const [changed] = slug
		? (
				await db.batch([
					db.insert(earlierSlug).select(
						db
							.select({
								slug: album.slug,
								albumId: album.id,
								createdAt: sql<Date>`${Date.now()}`.as('created_at')
							})
							.from(album)
							.where(and(allowed, ne(album.slug, slug)))
					),
					change,
					db.delete(earlierSlug).where(and(eq(earlierSlug.slug, slug), eq(earlierSlug.albumId, id)))
				])
			)[1]
		: await change;
	if (!changed) throw new SlugTaken();
	if (values.tags) await setTags(db, id, values.tags);
	return changed;
}

/** Gives an album without a cover one of its photos. */
export async function fillCover(db: Db, albumId: string) {
	const thumbnailFileId = await coverId(db, albumId, 'random');
	if (!thumbnailFileId) return;
	await db
		.update(album)
		.set({ thumbnailFileId })
		.where(and(eq(album.id, albumId), sql`${album.thumbnailFileId} is null`));
}

/** Every tag, for suggestions while typing. */
export const listTags = (db: Db) =>
	db
		.select({ slug: tag.slug, name: tag.name, nameEn: tag.nameEn })
		.from(tag)
		.orderBy(asc(tag.name));
