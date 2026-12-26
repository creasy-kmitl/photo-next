import { index, integer, primaryKey, snakeCase, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

const id = () => text().primaryKey();
const time = () => integer({ mode: 'timestamp_ms' });
const createdAt = () =>
	time()
		.notNull()
		.$defaultFn(() => new Date());
const updatedAt = () => createdAt().$onUpdate(() => new Date());

export const roles = ['user', 'staff', 'admin', 'super_admin'] as const;

// Better Auth reads and writes the next five tables. Its field names must stay as they are.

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

// Where the original photos live, and the files we serve ourselves.

export const storageConnection = snakeCase.table(
	'storage_connection',
	{
		id: id(),
		userId: text()
			.notNull()
			.references(() => user.id),
		provider: text().notNull(),
		/** The account's ID at the provider. */
		accountId: text().notNull(),
		accountName: text(),
		/** Encrypted. Never log it. */
		credentials: text(),
		status: text({ enum: ['active', 'reconnect', 'disconnected'] })
			.notNull()
			.default('active'),
		/** Lets one request at a time renew the provider's token. */
		refreshLockUntil: time(),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [uniqueIndex('one_connection').on(t.userId, t.provider, t.accountId)]
);

/** Every file in R2. */
export const file = snakeCase.table('file', {
	id: id(),
	key: text().notNull().unique(),
	/** Public and permanent. */
	url: text().notNull(),
	kind: text({
		enum: ['avatar', 'album_thumbnail', 'album_logo', 'photo_thumb', 'photo_preview']
	}).notNull(),
	mimeType: text().notNull(),
	size: integer().notNull(),
	width: integer(),
	height: integer(),
	uploadedBy: text()
		.notNull()
		.references(() => user.id),
	createdAt: createdAt()
});

// Names are in Thai, or whatever language they were typed in. The `En` columns are optional, and
// pages in English show the first text when they are empty.

export const category = snakeCase.table('category', {
	id: id(),
	name: text().notNull(),
	nameEn: text(),
	slug: text().notNull().unique(),
	position: integer().notNull().default(0)
});

export const album = snakeCase.table(
	'album',
	{
		id: id(),
		name: text().notNull(),
		nameEn: text(),
		slug: text().notNull().unique(),
		description: text(),
		descriptionEn: text(),
		/** `hide`: staff only. `unlist`: anyone with the link. `publish`: also in the album list. */
		visibility: text({ enum: ['hide', 'unlist', 'publish'] })
			.notNull()
			.default('hide'),
		/** When it was first set to `publish`. Null until then, and kept when it is hidden later. */
		publishedAt: time(),
		/** YYYY-MM-DD */
		eventDate: text(),
		categoryId: text().references(() => category.id, { onDelete: 'set null' }),
		thumbnailFileId: text().references(() => file.id, { onDelete: 'set null' }),
		logoFileId: text()
			.unique()
			.references(() => file.id),
		storageConnectionId: text()
			.notNull()
			.references(() => storageConnection.id),
		/** The folder's ID at the storage provider. */
		storageFolderRef: text(),
		createdBy: text()
			.notNull()
			.references(() => user.id),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		index('album_list').on(t.visibility, t.eventDate),
		index('album_by_category').on(t.categoryId),
		index('album_by_thumbnail').on(t.thumbnailFileId),
		index('album_by_storage').on(t.storageConnectionId)
	]
);

export const tag = snakeCase.table('tag', {
	id: id(),
	name: text().notNull(),
	nameEn: text(),
	slug: text().notNull().unique()
});

export const albumTag = snakeCase.table(
	'album_tag',
	{
		albumId: text()
			.notNull()
			.references(() => album.id, { onDelete: 'cascade' }),
		tagId: text()
			.notNull()
			.references(() => tag.id, { onDelete: 'cascade' })
	},
	(t) => [primaryKey({ columns: [t.albumId, t.tagId] }), index('album_by_tag').on(t.tagId)]
);

export const photo = snakeCase.table(
	'photo',
	{
		id: id(),
		/** The account that keeps the original. */
		storageConnectionId: text()
			.notNull()
			.references(() => storageConnection.id),
		uploadedBy: text()
			.notNull()
			.references(() => user.id),
		/** Only `ready` photos are shown. */
		status: text({ enum: ['uploading', 'ready', 'failed', 'missing', 'deleting'] })
			.notNull()
			.default('uploading'),
		/** The original's ID at the storage provider. */
		storageRef: text(),
		thumbFileId: text()
			.unique()
			.references(() => file.id),
		previewFileId: text()
			.unique()
			.references(() => file.id),
		fileName: text().notNull(),
		mimeType: text().notNull(),
		size: integer().notNull(),
		/** SHA-256 */
		checksum: text().notNull(),
		width: integer(),
		height: integer(),
		/** From EXIF, or the upload time when the file has none. */
		takenAt: time().notNull(),
		exif: text({ mode: 'json' }),
		createdAt: createdAt()
	},
	(t) => [index('photo_by_storage').on(t.storageConnectionId)]
);

/** `checksum` and `takenAt` are copied from the photo, to stop duplicates and to sort. */
export const albumPhoto = snakeCase.table(
	'album_photo',
	{
		albumId: text()
			.notNull()
			.references(() => album.id),
		photoId: text()
			.notNull()
			.references(() => photo.id, { onDelete: 'cascade' }),
		checksum: text().notNull(),
		takenAt: time().notNull(),
		addedBy: text()
			.notNull()
			.references(() => user.id),
		createdAt: createdAt()
	},
	(t) => [
		primaryKey({ columns: [t.albumId, t.photoId] }),
		uniqueIndex('album_no_dup').on(t.albumId, t.checksum),
		index('album_photo_order').on(t.albumId, t.takenAt, t.photoId),
		index('album_by_photo').on(t.photoId)
	]
);
