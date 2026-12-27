import { and, eq, isNull, notExists } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import type { createDb } from './db';
import { user } from './db/schema';

/**
 * Makes this user the first super admin if their verified email is the configured one.
 * It is a single statement, so two logins at once cannot both pass the check.
 */
export async function promoteFirstSuperAdmin(
	db: ReturnType<typeof createDb>,
	userId: string,
	configuredEmail: string
) {
	if (!configuredEmail) return;
	const other = alias(user, 'other');
	await db
		.update(user)
		.set({ role: 'super_admin' })
		.where(
			and(
				eq(user.id, userId),
				eq(user.email, configuredEmail.trim().toLowerCase()),
				eq(user.emailVerified, true),
				isNull(user.suspendedAt),
				notExists(db.select({ id: other.id }).from(other).where(eq(other.role, 'super_admin')))
			)
		);
}
