// The people who were invited to help with an album.
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { HTTPError } from 'elysia';
import type { createDb } from './db';
import { album, albumHelper, user } from './db/schema';

type Db = ReturnType<typeof createDb>;

/** Nobody who has logged in here goes by this username or email. */
export class NoSuchPerson extends HTTPError.id('no-such-person', 404) {}

const person = {
	id: user.id,
	name: user.name,
	username: user.username,
	avatarUrl: user.image
};

/** Who looks after an album. For the people who may change that. */
export async function readHelpers(db: Db, albumId: string) {
	const [[owner], helpers] = await db.batch([
		db
			.select(person)
			.from(album)
			.innerJoin(user, eq(user.id, album.createdBy))
			.where(eq(album.id, albumId)),
		db
			.select(person)
			.from(albumHelper)
			.innerJoin(user, eq(user.id, albumHelper.userId))
			.where(eq(albumHelper.albumId, albumId))
			.orderBy(asc(albumHelper.createdAt), asc(user.id))
	]);
	// Undefined when the album was deleted a moment ago.
	return owner && { owner, helpers };
}

/**
 * Lets someone help with an album. `who`: the whole username, with or without @, or the email they log
 * in with. Someone who looks after it already stays as they are.
 */
export async function addHelper(db: Db, albumId: string, who: string) {
	const text = who.trim().toLowerCase().replace(/^@/, '');
	const [found] = await db
		.select({ id: user.id })
		.from(user)
		.where(
			and(
				text.includes('@')
					? // An address that is not verified may belong to someone else.
						and(eq(sql`lower(${user.email})`, text), eq(user.emailVerified, true))
					: eq(user.username, text),
				isNull(user.suspendedAt),
				isNull(user.deletedAt)
			)
		);
	if (!found) throw new NoSuchPerson();
	await db
		.insert(albumHelper)
		.select(
			db
				.select({
					albumId: album.id,
					userId: sql<string>`${found.id}`.as('user_id'),
					createdAt: sql<Date>`${Date.now()}`.as('created_at')
				})
				.from(album)
				.where(and(eq(album.id, albumId), sql`${album.createdBy} <> ${found.id}`))
		)
		.onConflictDoNothing();
}

/** Takes someone out of an album. What they added stays. */
export const removeHelper = (db: Db, albumId: string, userId: string) =>
	db
		.delete(albumHelper)
		.where(and(eq(albumHelper.albumId, albumId), eq(albumHelper.userId, userId)));
