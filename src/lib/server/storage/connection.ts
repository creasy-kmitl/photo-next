import { and, asc, eq } from 'drizzle-orm';
import type { createDb } from '../db';
import { storageConnection } from '../db/schema';
import { isLocal } from './local';

type Db = ReturnType<typeof createDb>;

/** The storage that a new album of this person goes to. Undefined when they have connected none. */
export async function ownStorage(db: Db, userId: string) {
	const [found] = await db
		.select({ id: storageConnection.id })
		.from(storageConnection)
		.where(and(eq(storageConnection.userId, userId), eq(storageConnection.status, 'active')))
		.orderBy(asc(storageConnection.createdAt))
		.limit(1);
	if (found || !isLocal()) return found?.id;

	// On this computer nobody has to connect a real account first.
	const id = `local-${userId}`;
	await db
		.insert(storageConnection)
		.values({ id, userId, provider: 'local', accountId: userId, accountName: 'Local' })
		.onConflictDoNothing();
	return id;
}
