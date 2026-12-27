import { and, eq } from 'drizzle-orm';
import type { createDb } from '../db';
import { storageConnection } from '../db/schema';
import { isLocal } from './local';

type Db = ReturnType<typeof createDb>;

/** Where a new album can keep its photos. `local` stands in for a real account on this computer. */
export const storageChoices = ['creasy-file', 'local'] as const;
export type StorageChoice = (typeof storageChoices)[number];

/** This person's own account at that provider. Undefined when it is not connected, or needs that again. */
export async function ownStorage(db: Db, userId: string, provider: StorageChoice) {
	if (provider === 'local') {
		if (!isLocal()) return;
		const id = `local-${userId}`;
		await db
			.insert(storageConnection)
			.values({ id, userId, provider, accountId: userId, accountName: 'Local' })
			.onConflictDoNothing();
		return id;
	}
	const [found] = await db
		.select({ id: storageConnection.id })
		.from(storageConnection)
		.where(
			and(
				eq(storageConnection.userId, userId),
				eq(storageConnection.provider, provider),
				eq(storageConnection.status, 'active')
			)
		);
	return found?.id;
}
