import { asc, count, eq, sql } from 'drizzle-orm';
import { HTTPError } from 'elysia';
import { slugify } from '../slug';
import type { createDb } from './db';
import { album, albumTag, category, tag } from './db/schema';

type Db = ReturnType<typeof createDb>;

export const labelKinds = ['categories', 'tags'] as const;
export type LabelKind = (typeof labelKinds)[number];
export const longestLabel = 60;

export class LabelTaken extends HTTPError.id('name-taken', 409) {}

const tables = { categories: category, tags: tag };

/** Every category and tag, with the number of albums that have it. */
export async function listLabels(db: Db) {
	const [categories, tags] = await Promise.all([
		db
			.select({
				id: category.id,
				name: category.name,
				nameEn: category.nameEn,
				albums: count(album.id)
			})
			.from(category)
			.leftJoin(album, eq(album.categoryId, category.id))
			.groupBy(category.id)
			.orderBy(asc(category.position), asc(category.name)),
		db
			.select({ id: tag.id, name: tag.name, nameEn: tag.nameEn, albums: count(albumTag.albumId) })
			.from(tag)
			.leftJoin(albumTag, eq(albumTag.tagId, tag.id))
			.groupBy(tag.id)
			.orderBy(asc(tag.name))
	]);
	return { categories, tags };
}

type Names = { name: string; nameEn?: string | null };

/** Two labels that differ only in capital letters would look like a mistake. */
async function checkName(db: Db, kind: LabelKind, name: string, id?: string) {
	const table = tables[kind];
	const all = await db.select({ id: table.id, name: table.name }).from(table);
	const same = (other: string) => other.trim().toLowerCase() === name.trim().toLowerCase();
	if (all.some((other) => other.id !== id && same(other.name))) throw new LabelTaken();
}

export async function addLabel(db: Db, kind: LabelKind, { name, nameEn }: Names) {
	await checkName(db, kind, name);
	const values = { id: crypto.randomUUID(), name: name.trim(), nameEn: nameEn?.trim() || null };
	const wanted = slugify(values.nameEn ?? '') || slugify(values.name);
	const random = `${kind === 'tags' ? 'tag' : 'category'}-${values.id.slice(0, 8)}`;
	for (const slug of wanted ? [wanted, random] : [random]) {
		const [made] =
			kind === 'tags'
				? await db
						.insert(tag)
						.values({ ...values, slug })
						.onConflictDoNothing()
						.returning({ id: tag.id })
				: await db
						.insert(category)
						.values({
							...values,
							slug,
							position: sql`(select coalesce(max(position), 0) + 1 from category)`
						})
						.onConflictDoNothing()
						.returning({ id: category.id });
		if (made) return made;
	}
	throw new LabelTaken();
}

/** The slug stays, because links and filters use it. False when there is no such label. */
export async function renameLabel(db: Db, kind: LabelKind, id: string, { name, nameEn }: Names) {
	await checkName(db, kind, name, id);
	const table = tables[kind];
	const changed = await db
		.update(table)
		.set({ name: name.trim(), nameEn: nameEn?.trim() || null })
		.where(eq(table.id, id))
		.returning({ id: table.id });
	return changed.length > 0;
}

/** Albums that have it stay, without it. */
export async function deleteLabel(db: Db, kind: LabelKind, id: string) {
	const table = tables[kind];
	const gone = await db.delete(table).where(eq(table.id, id)).returning({ id: table.id });
	return gone.length > 0;
}
