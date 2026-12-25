import { index, integer, snakeCase, text } from 'drizzle-orm/sqlite-core';

const id = () => text().primaryKey();
const time = () => integer({ mode: 'timestamp_ms' });
const createdAt = () =>
	time()
		.notNull()
		.$defaultFn(() => new Date());
const updatedAt = () => createdAt().$onUpdate(() => new Date());

export const roles = ['user', 'staff', 'admin', 'super_admin'] as const;

/** Placeholder that proves migrations and reads work. Remove it with the first real page. */
export const setupCheck = snakeCase.table('setup_check', {
	id: integer().primaryKey(),
	message: text().notNull()
});

// Better Auth reads and writes the five tables below. Its field names must stay as they are.

export const user = snakeCase.table('user', {
	id: id(),
	name: text().notNull(),
	email: text().notNull().unique(),
	emailVerified: integer({ mode: 'boolean' }).notNull().default(false),
	image: text(),
	createdAt: createdAt(),
	updatedAt: updatedAt(),
	role: text({ enum: roles }).notNull().default('user'),
	/** Set while the account is suspended. */
	suspendedAt: time()
});

export const session = snakeCase.table(
	'session',
	{
		id: id(),
		userId: text()
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		token: text().notNull().unique(),
		expiresAt: time().notNull(),
		ipAddress: text(),
		userAgent: text(),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [index('session_by_user').on(t.userId)]
);

export const account = snakeCase.table(
	'account',
	{
		id: id(),
		userId: text()
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		providerId: text().notNull(),
		accountId: text().notNull(),
		accessToken: text(),
		refreshToken: text(),
		idToken: text(),
		accessTokenExpiresAt: time(),
		refreshTokenExpiresAt: time(),
		scope: text(),
		/** Better Auth requires the column. We have no password login. */
		password: text(),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [index('account_by_user').on(t.userId)]
);

export const verification = snakeCase.table(
	'verification',
	{
		id: id(),
		identifier: text().notNull(),
		value: text().notNull(),
		expiresAt: time().notNull(),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [index('verification_by_identifier').on(t.identifier)]
);

export const passkey = snakeCase.table(
	'passkey',
	{
		id: id(),
		name: text(),
		publicKey: text().notNull(),
		userId: text()
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		credentialID: text('credential_id').notNull().unique(),
		counter: integer().notNull(),
		deviceType: text().notNull(),
		backedUp: integer({ mode: 'boolean' }).notNull(),
		transports: text(),
		aaguid: text(),
		createdAt: createdAt()
	},
	(t) => [index('passkey_by_user').on(t.userId)]
);
