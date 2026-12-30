import { count, eq, sql } from 'drizzle-orm';
import { HTTPError } from 'elysia';
import type { AuthUser } from './auth';
import type { createDb } from './db';
import {
	account,
	album,
	albumHelper,
	creatorRequest,
	faceSearchCount,
	favorite,
	passkey,
	photo,
	session,
	storageConnection,
	user
} from './db/schema';
import { afterwards } from './env';
import { removePicture } from './profile';
import { revoke } from './storage/creasy-tokens';

type Db = ReturnType<typeof createDb>;

export class StillSuperAdmin extends HTTPError.id('still-super-admin', 409) {}
export class StorageInUse extends HTTPError.id('storage-in-use', 409) {}

/** How many albums keep their photos in this person's own storage, and whether any photo does. */
export async function storageInUse(db: Db, userId: string) {
	const [[{ albums }], [kept]] = await Promise.all([
		db
			.select({ albums: count() })
			.from(album)
			.innerJoin(storageConnection, eq(storageConnection.id, album.storageConnectionId))
			.where(eq(storageConnection.userId, userId)),
		// A photo can be in another person's album after its own album is gone.
		db
			.select({ id: photo.id })
			.from(photo)
			.innerJoin(storageConnection, eq(storageConnection.id, photo.storageConnectionId))
			.where(eq(storageConnection.userId, userId))
			.limit(1)
	]);
	return { albums, inUse: albums > 0 || Boolean(kept) };
}

/**
 * Deletes everything about a person except what they did for the site: photos, albums and the
 * history of roles and suspensions. Those point to a row without a name.
 */
export async function deleteAccount(
	db: Db,
	bucket: App.Platform['env']['FILES'],
	{ id, role }: Pick<AuthUser, 'id' | 'role'>
) {
	// There must always be one, and they are only changed in the database.
	if (role === 'super_admin') throw new StillSuperAdmin();
	if ((await storageInUse(db, id)).inUse) throw new StorageInUse();
	// First, because it can fail, and then the person can try again.
	await removePicture(db, bucket, id);
	const connected = await db
		.select({ credentials: storageConnection.credentials })
		.from(storageConnection)
		.where(eq(storageConnection.userId, id));
	await db.batch([
		db.delete(session).where(eq(session.userId, id)),
		db.delete(account).where(eq(account.userId, id)),
		db.delete(passkey).where(eq(passkey.userId, id)),
		db.delete(favorite).where(eq(favorite.userId, id)),
		db.delete(albumHelper).where(eq(albumHelper.userId, id)),
		db.delete(creatorRequest).where(eq(creatorRequest.userId, id)),
		db.delete(faceSearchCount).where(eq(faceSearchCount.userId, id)),
		db
			.update(storageConnection)
			.set({
				credentials: null,
				accountName: null,
				accountId: sql`'deleted-' || ${storageConnection.id}`,
				status: 'disconnected'
			})
			.where(eq(storageConnection.userId, id)),
		db
			.update(user)
			.set({
				name: '',
				email: `${id}@deleted.invalid`,
				emailVerified: false,
				image: null,
				username: null,
				showCredit: false,
				role: 'user',
				albumLimit: null,
				deletedAt: new Date()
			})
			.where(eq(user.id, id))
	]);
	for (const { credentials } of connected) if (credentials) afterwards(() => revoke(credentials));
}
