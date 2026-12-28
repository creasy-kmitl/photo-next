import { eq } from 'drizzle-orm';
import { HTTPError } from 'elysia';
import { jpegSize } from '../jpeg';
import { coverSide, largestCopy, logoSide } from '../picture-sizes';
import { pngSize } from '../png';
import { findAlbumId } from './album';
import type { createDb } from './db';
import { album, file } from './db/schema';
import { getEnv } from './env';
import { storePicture } from './files';

type Db = ReturnType<typeof createDb>;

export class PictureUnusable extends HTTPError.id('picture-unusable', 422) {}

const pictures = {
	cover: { kind: 'album_thumbnail', mimeType: 'image/jpeg', read: jpegSize, side: coverSide },
	// PNG, because many logos are see-through.
	logo: { kind: 'album_logo', mimeType: 'image/png', read: pngSize, side: logoSide }
} as const;

/**
 * Gives an album a cover or a logo of its own, and returns its address. Follow it with `cleanUp`,
 * which deletes the old one. Undefined when there is no such album.
 */
export async function setAlbumPicture(
	db: Db,
	slugOrId: string,
	which: keyof typeof pictures,
	{ bytes, blur }: { bytes: Uint8Array; blur?: string },
	userId: string
) {
	const { kind, mimeType, read, side } = pictures[which];
	const size = bytes.byteLength <= largestCopy ? read(bytes) : undefined;
	if (!size?.width || !size.height || Math.max(size.width, size.height) > side)
		throw new PictureUnusable();
	const id = await findAlbumId(db, slugOrId, true);
	if (!id) return;
	const bucket = getEnv().FILES;
	const stored = await storePicture(bucket, kind, { bytes, mimeType, blur, ...size }, userId);
	try {
		await db.batch([
			db.insert(file).values(stored),
			db
				.update(album)
				.set(which === 'cover' ? { thumbnailFileId: stored.id } : { logoFileId: stored.id })
				.where(eq(album.id, id))
		]);
	} catch (error) {
		await bucket.delete(stored.key);
		throw error;
	}
	return { url: stored.url };
}

/** Follow it with `cleanUp`. Undefined when there is no such album. */
export async function removeLogo(db: Db, slugOrId: string) {
	const id = await findAlbumId(db, slugOrId, true);
	if (!id) return;
	await db.update(album).set({ logoFileId: null }).where(eq(album.id, id));
	return true;
}
