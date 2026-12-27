import { and, eq, ne, sql } from 'drizzle-orm';
import { jpegSize } from '../jpeg';
import type { createDb } from './db';
import { file, user } from './db/schema';
import { publicKey, publicUrl } from './public-files';

type Db = ReturnType<typeof createDb>;
type Bucket = App.Platform['env']['FILES'];

export async function isUsernameFree(db: Db, username: string, userId: string) {
	const [taken] = await db
		.select({ id: user.id })
		.from(user)
		.where(and(eq(user.username, username), ne(user.id, userId)));
	return !taken;
}

/** Returns false, and changes nothing, when someone else has the username. */
export async function saveProfile(
	db: Db,
	userId: string,
	change: { name?: string; username?: string; showCredit?: boolean }
) {
	if (Object.values(change).every((value) => value === undefined)) return true;
	try {
		await db.update(user).set(change).where(eq(user.id, userId));
		return true;
	} catch (error) {
		// The database decides, because two people can ask for the same one at once.
		if (change.username && !(await isUsernameFree(db, change.username, userId))) return false;
		throw error;
	}
}

export const largestPicture = 1_000_000;
export const pictureSide = { min: 16, max: 1024 };

/** The browser cuts the picture and sends a square JPEG, whatever the file was. */
export function isProfilePicture(picture: Uint8Array) {
	const { width, height } = jpegSize(picture) ?? { width: 0, height: 0 };
	return width === height && width >= pictureSide.min && width <= pictureSide.max;
}

/** Returns the address of the new picture. */
export async function setPicture(db: Db, bucket: Bucket, userId: string, picture: Uint8Array) {
	const id = crypto.randomUUID();
	const path = `avatar/${id}.jpg`;
	const [key, url] = [publicKey(path), publicUrl(path)];
	const mimeType = 'image/jpeg';
	const { width, height } = jpegSize(picture)!;

	await bucket.put(key, picture, { httpMetadata: { contentType: mimeType } });
	try {
		await db.batch([
			db.insert(file).values({
				id,
				key,
				url,
				kind: 'avatar',
				mimeType,
				size: picture.byteLength,
				width,
				height,
				uploadedBy: userId
			}),
			db.update(user).set({ image: url }).where(eq(user.id, userId))
		]);
	} catch (error) {
		await bucket.delete(key);
		throw error;
	}
	await deleteOldPictures(db, bucket, userId);
	return url;
}

/** Leaves the person with their initial. Also forgets a picture from Google or Creasy. */
export async function removePicture(db: Db, bucket: Bucket, userId: string) {
	await db.update(user).set({ image: null }).where(eq(user.id, userId));
	await deleteOldPictures(db, bucket, userId);
}

/** Deletes every uploaded picture that the person no longer uses. */
async function deleteOldPictures(db: Db, bucket: Bucket, userId: string) {
	const inUse = db.select({ url: user.image }).from(user).where(eq(user.id, userId));
	const old = await db
		.select({ id: file.id, key: file.key })
		.from(file)
		.where(
			and(eq(file.kind, 'avatar'), eq(file.uploadedBy, userId), sql`${file.url} is not (${inUse})`)
		);
	for (const { id, key } of old) {
		// The row goes last, so that the next change tries again what failed here.
		await bucket.delete(key);
		await db.delete(file).where(eq(file.id, id));
	}
}
