import { and, asc, eq, ne } from 'drizzle-orm';
import type { createDb } from '../db';
import { storageConnection } from '../db/schema';
import { isLocal } from './local';

type Db = ReturnType<typeof createDb>;

/** The storage that a new album of this person goes to. Undefined when they have connected none. */
export async function ownStorage(db: Db, userId: string) {
	const [found] = await db
		.select({
			id: storageConnection.id,
			provider: storageConnection.provider,
			status: storageConnection.status
		})
		.from(storageConnection)
		.where(and(eq(storageConnection.userId, userId), ne(storageConnection.status, 'disconnected')))
		// A real account comes before the stand-in for one.
		.orderBy(eq(storageConnection.provider, 'local'), asc(storageConnection.createdAt))
		.limit(1);
	if (found?.status === 'active') return found.id;
	// Their photos belong in the real account, once it is connected again.
	if (found || !isLocal()) return;

	// On this computer nobody has to connect a real account first.
	const id = `local-${userId}`;
	await db
		.insert(storageConnection)
		.values({ id, userId, provider: 'local', accountId: userId, accountName: 'Local' })
		.onConflictDoNothing();
	return id;
}
