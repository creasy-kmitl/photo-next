import { and, count, eq, sql } from 'drizzle-orm';
import type { createDb } from '../db';
import { album, photo, storageConnection } from '../db/schema';
import { storageUsage } from '.';
import { storageColumns } from './columns';
import { provider } from './connect-creasy-file';

type Db = ReturnType<typeof createDb>;

const mine = (userId: string) =>
	and(eq(storageConnection.userId, userId), eq(storageConnection.provider, provider));

/** Whether this person has connected a Creasy File, even if it does not work now. */
export const hasCreasyFile = async (db: Db, userId: string) =>
	(await db.select({ id: storageConnection.id }).from(storageConnection).where(mine(userId)))
		.length > 0;

export type OwnStorage = {
	accountName: string | null;
	status: 'active' | 'reconnect' | 'disconnected';
	/** How many albums keep their photos there. */
	albums: number;
	/** Albums or photos need it, so it cannot be disconnected. */
	inUse: boolean;
	/** In bytes, like the next two. Of the photos that this site keeps there. */
	photos: number;
	/** Null while the account cannot be reached. */
	used: number | null;
	total: number | null;
};

/** The Creasy File of this person. Null when they have connected none. */
export async function ownCreasyFile(db: Db, userId: string): Promise<OwnStorage | null> {
	const read = () =>
		db
			.select({
				accountName: storageConnection.accountName,
				status: storageConnection.status,
				storage: storageColumns
			})
			.from(storageConnection)
			.where(mine(userId));
	const [found] = await read();
	if (!found) return null;
	const [[{ photos, files }], [{ albums }], usage] = await Promise.all([
		db
			.select({ photos: sql<number>`coalesce(sum(${photo.size}), 0)`, files: count() })
			.from(photo)
			.where(eq(photo.storageConnectionId, found.storage.id)),
		db
			.select({ albums: count() })
			.from(album)
			.where(eq(album.storageConnectionId, found.storage.id)),
		found.status === 'active' ? storageUsage(found.storage) : null
	]);
	// Asking for the space is what finds out that the connection is gone.
	const [{ status, accountName }] = found.status === 'active' && !usage ? await read() : [found];
	return {
		accountName,
		status,
		albums,
		inUse: albums + files > 0,
		photos,
		used: usage?.used ?? null,
		total: usage?.total ?? null
	};
}
