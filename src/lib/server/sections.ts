import { and, asc, eq, sql } from 'drizzle-orm';
import { HTTPError } from 'elysia';
import { slugify } from '../slug';
import { findAlbumId } from './album';
import type { createDb } from './db';
import { albumPhoto, photoSection, section } from './db/schema';

type Db = ReturnType<typeof createDb>;

export class OtherSections extends HTTPError.id('sections-changed', 409) {}

const inAlbum = (albumId: string, slug: string) =>
	and(eq(section.albumId, albumId), eq(section.slug, slug));

/** Adds an empty section after the others. Undefined when there is no such album. */
export async function addSection(
	db: Db,
	album: string,
	{ name, nameEn }: { name: string; nameEn?: string | null }
) {
	const albumId = await findAlbumId(db, album, true);
	if (!albumId) return;
	const base = slugify(name) || `section-${crypto.randomUUID().slice(0, 8)}`;
	const last = sql<number>`(select coalesce(max(position), -1) + 1 from section where album_id = ${albumId})`;
	for (let number = 1; ; number++) {
		const [made] = await db
			.insert(section)
			.values({
				id: crypto.randomUUID(),
				albumId,
				slug: number === 1 ? base : `${base}-${number}`,
				name: name.trim(),
				nameEn: nameEn?.trim() || null,
				position: last
			})
			.onConflictDoNothing()
			.returning({ slug: section.slug });
		if (made) return made;
	}
}

/** Renames a section. Its slug stays, so links to it keep working. Undefined when it is not there. */
export async function renameSection(
	db: Db,
	album: string,
	slug: string,
	{ name, nameEn }: { name?: string; nameEn?: string | null }
) {
	const albumId = await findAlbumId(db, album, true);
	if (!albumId) return;
	const [changed] = await db
		.update(section)
		.set({
			// Keeps the statement valid when nothing changes.
			slug,
			name: name?.trim(),
			nameEn: nameEn === undefined ? undefined : nameEn?.trim() || null
		})
		.where(inAlbum(albumId, slug))
		.returning({ slug: section.slug });
	return changed;
}

/** Deletes a section. Its photos stay in the album. Undefined when it is not there. */
export async function deleteSection(db: Db, album: string, slug: string) {
	const albumId = await findAlbumId(db, album, true);
	if (!albumId) return;
	const [gone] = await db
		.delete(section)
		.where(inAlbum(albumId, slug))
		.returning({ slug: section.slug });
	return gone;
}

/** Puts the sections in this order. `slugs` must have each of them once. */
export async function orderSections(db: Db, album: string, slugs: string[]) {
	const albumId = await findAlbumId(db, album, true);
	if (!albumId) return;
	const found = await db
		.select({ slug: section.slug })
		.from(section)
		.where(eq(section.albumId, albumId))
		.orderBy(asc(section.position));
	const wanted = new Set(slugs);
	if (
		wanted.size !== slugs.length ||
		found.length !== slugs.length ||
		!found.every(({ slug }) => wanted.has(slug))
	)
		throw new OtherSections();
	await db
		.update(section)
		.set({
			position: sql`(select key from json_each(${JSON.stringify(slugs)}) where value = ${section.slug})`
		})
		.where(eq(section.albumId, albumId));
	return { sections: slugs };
}

/** Puts photos in a section and takes others out. Leaves out photos that are not in the album. */
export async function changeSection(
	db: Db,
	album: string,
	slug: string,
	{ add = [], remove = [] }: { add?: string[]; remove?: string[] }
) {
	const albumId = await findAlbumId(db, album, true);
	if (!albumId) return;
	const [found] = await db.select({ id: section.id }).from(section).where(inAlbum(albumId, slug));
	if (!found) return;
	const [, , [{ photos }]] = await db.batch([
		db.delete(photoSection).where(
			and(
				eq(photoSection.sectionId, found.id),
				// One value, because D1 takes at most 100 in a query.
				sql`${photoSection.photoId} in (select value from json_each(${JSON.stringify(remove)}))`
			)
		),
		db
			.insert(photoSection)
			.select(
				db
					.select({
						albumId: albumPhoto.albumId,
						sectionId: sql<string>`${found.id}`.as('section_id'),
						photoId: albumPhoto.photoId
					})
					.from(albumPhoto)
					.where(
						and(
							eq(albumPhoto.albumId, albumId),
							sql`${albumPhoto.photoId} in (select value from json_each(${JSON.stringify(add)}))`
						)
					)
			)
			.onConflictDoNothing(),
		db
			.select({ photos: sql<number>`count(*)` })
			.from(photoSection)
			.where(eq(photoSection.sectionId, found.id))
	]);
	return { photos };
}
