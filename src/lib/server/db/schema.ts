import { sql } from 'drizzle-orm';
import {
	foreignKey,
	index,
	integer,
	primaryKey,
	snakeCase,
	text,
	uniqueIndex
} from 'drizzle-orm/sqlite-core';
import type { Exif } from '../../exif';

const id = () => text().primaryKey();
const time = () => integer({ mode: 'timestamp_ms' });
const createdAt = () =>
	time()
		.notNull()
		.$defaultFn(() => new Date());
const updatedAt = () => createdAt().$onUpdate(() => new Date());

export const roles = ['user', 'creator', 'staff', 'admin', 'super_admin'] as const;

// Better Auth reads and writes the next five tables. Its field names must stay as they are.

export const user = snakeCase.table(
	'user',
	{
		id: id(),
		name: text().notNull(),
		email: text().notNull().unique(),
		emailVerified: integer({ mode: 'boolean' }).notNull().default(false),
		image: text(),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
		/** See `usernameProblem()`. Null until the person chooses one. */
		username: text(),
		/** Off when the person does not want their name on the photos they uploaded. */
		showCredit: integer({ mode: 'boolean' }).notNull().default(true),
		role: text({ enum: roles }).notNull().default('user'),
		/** How many albums they may have. Null for the usual number: `album-limit.ts`. */
		albumLimit: integer(),
		/** Set while the account is suspended. */
		suspendedAt: time(),
		/**
		 * Set when the person deleted their account. Only an empty row is left, because the photos
		 * they uploaded still point to it.
		 */
		deletedAt: time()
	},
	// Not unique() on the column: SQLite then has to rebuild the table, and D1 would delete every
	// session and account along with the old one.
	(t) => [uniqueIndex('one_username').on(t.username)]
);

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

// Who may do what, and how that changed.

export const roleChange = snakeCase.table(
	'role_change',
	{
		id: id(),
		userId: text()
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		fromRole: text({ enum: roles }).notNull(),
		toRole: text({ enum: roles }).notNull(),
		changedBy: text()
			.notNull()
			.references(() => user.id),
		createdAt: createdAt()
	},
	(t) => [index('role_change_by_user').on(t.userId, t.createdAt)]
);

/** Why and by whom. Whether someone is suspended now is only in `user.suspendedAt`. */
export const suspension = snakeCase.table(
	'suspension',
	{
		id: id(),
		userId: text()
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		reason: text().notNull(),
		suspendedBy: text()
			.notNull()
			.references(() => user.id),
		liftedBy: text().references(() => user.id),
		liftedAt: time(),
		/** The same as `user.suspendedAt` while it lasts. */
		createdAt: createdAt()
	},
	(t) => [index('suspension_by_user').on(t.userId, t.createdAt)]
);

/** What a suspended person says about it. */
export const appeal = snakeCase.table(
	'appeal',
	{
		id: id(),
		userId: text()
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		message: text().notNull(),
		status: text({ enum: ['open', 'approved', 'rejected'] })
			.notNull()
			.default('open'),
		reviewedBy: text().references(() => user.id),
		reviewNote: text(),
		reviewedAt: time(),
		createdAt: createdAt()
	},
	(t) => [
		index('appeal_by_user').on(t.userId, t.createdAt),
		uniqueIndex('one_open_appeal')
			.on(t.userId)
			.where(sql`status = 'open'`)
	]
);

/** Someone with an address of KMITL asks to become a creator, or a creator asks for more albums. */
export const creatorRequest = snakeCase.table(
	'creator_request',
	{
		id: id(),
		userId: text()
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		/** The club, faculty or team that the photos are for. */
		team: text().notNull(),
		purpose: text().notNull(),
		/** How many albums they want to have in all. */
		albums: integer().notNull(),
		status: text({ enum: ['open', 'approved', 'rejected'] })
			.notNull()
			.default('open'),
		reviewedBy: text().references(() => user.id),
		reviewNote: text(),
		reviewedAt: time(),
		createdAt: createdAt()
	},
	(t) => [
		index('creator_request_by_user').on(t.userId, t.createdAt),
		index('creator_request_by_status').on(t.status, t.createdAt),
		uniqueIndex('one_open_creator_request')
			.on(t.userId)
			.where(sql`status = 'open'`)
	]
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
	/** A few pixels of it as a `data:` address, to show until it is here. */
	blur: text(),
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
		/** `hide`: staff and the people who look after it. `unlist`: anyone with the link. `publish`: also in the album list. */
		visibility: text({ enum: ['hide', 'unlist', 'publish'] })
			.notNull()
			.default('hide'),
		/** When it was first set to `publish`. Null until then, and kept when it is hidden later. */
		publishedAt: time(),
		/** People who are logged in can look for photos by a face. Never in a hidden album. */
		faceSearch: integer({ mode: 'boolean' }).notNull().default(false),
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
		index('album_by_storage').on(t.storageConnectionId),
		index('album_by_owner').on(t.createdBy)
	]
);

/** People who were invited to add photos to one album and to edit it, whatever their role is. */
export const albumHelper = snakeCase.table(
	'album_helper',
	{
		albumId: text()
			.notNull()
			.references(() => album.id, { onDelete: 'cascade' }),
		userId: text()
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		createdAt: createdAt()
	},
	(t) => [primaryKey({ columns: [t.albumId, t.userId] }), index('helper_by_user').on(t.userId)]
);

/** Slugs that albums had before, so that links with them go on working. No other album may take one. */
export const earlierSlug = snakeCase.table(
	'earlier_slug',
	{
		slug: text().primaryKey(),
		albumId: text()
			.notNull()
			.references(() => album.id, { onDelete: 'cascade' }),
		createdAt: createdAt()
	},
	(t) => [index('earlier_slug_by_album').on(t.albumId)]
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

/** A group of photos inside one album. */
export const section = snakeCase.table(
	'section',
	{
		id: id(),
		albumId: text()
			.notNull()
			.references(() => album.id, { onDelete: 'cascade' }),
		name: text().notNull(),
		nameEn: text(),
		slug: text().notNull(),
		position: integer().notNull().default(0),
		createdAt: createdAt()
	},
	(t) => [
		uniqueIndex('section_slug').on(t.albumId, t.slug),
		// photo_section refers to both columns.
		uniqueIndex('section_in_album').on(t.id, t.albumId)
	]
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
		exif: text({ mode: 'json' }).$type<Exif>(),
		createdAt: createdAt()
	},
	(t) => [
		index('photo_by_storage').on(t.storageConnectionId),
		index('photo_by_uploader').on(t.uploadedBy)
	]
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

/** The keys make sure that a photo and its section are in the same album. */
export const photoSection = snakeCase.table(
	'photo_section',
	{
		albumId: text().notNull(),
		sectionId: text().notNull(),
		photoId: text().notNull()
	},
	(t) => [
		primaryKey({ columns: [t.sectionId, t.photoId] }),
		index('section_by_photo').on(t.albumId, t.photoId),
		foreignKey({
			columns: [t.sectionId, t.albumId],
			foreignColumns: [section.id, section.albumId]
		}).onDelete('cascade'),
		foreignKey({
			columns: [t.albumId, t.photoId],
			foreignColumns: [albumPhoto.albumId, albumPhoto.photoId]
		}).onDelete('cascade')
	]
);

/** The photos a person has marked with a heart. */
export const favorite = snakeCase.table(
	'favorite',
	{
		userId: text()
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		photoId: text()
			.notNull()
			.references(() => photo.id, { onDelete: 'cascade' }),
		createdAt: createdAt()
	},
	(t) => [primaryKey({ columns: [t.userId, t.photoId] }), index('favorite_by_photo').on(t.photoId)]
);

/** How often a person searched by face lately, so that nobody collects everyone. Never for whom. */
export const faceSearchCount = snakeCase.table('face_search_count', {
	userId: text()
		.primaryKey()
		.references(() => user.id, { onDelete: 'cascade' }),
	since: time().notNull(),
	count: integer().notNull()
});
