// How many albums a creator may have. Admins have no limit.
import { count, eq, sql } from 'drizzle-orm';
import { HTTPError } from 'elysia';
import { can, type Viewer } from './access';
import type { createDb } from './db';
import { album, user } from './db/schema';

type Db = ReturnType<typeof createDb>;

/** For people who were given no number of their own. */
export const usualAlbums = 1;

/** Nothing was made: this person has as many albums as they may have. */
export class AlbumLimit extends HTTPError.id('album-limit', 409) {}

/** The number for the person in the same query. Deleted albums give their place back. */
export const albumLimit = sql<number>`coalesce(${user.albumLimit}, ${sql.raw(String(usualAlbums))})`;
export const albumsMade = (db: Db) =>
	sql<number>`${db.select({ made: count() }).from(album).where(eq(album.createdBy, user.id))}`;

/** Whether this person may make a certain number of albums. Admins manage every album anyway. */
export const hasAlbumLimit = (viewer: Viewer) =>
	can(viewer, 'albums:create') && !can(viewer, 'albums:manage');

/** How many albums this person has and may have. */
export async function readAlbumLimit(db: Db, userId: string) {
	const [found] = await db
		.select({ made: albumsMade(db), limit: albumLimit })
		.from(user)
		.where(eq(user.id, userId));
	return found;
}
