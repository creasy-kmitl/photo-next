import type { file } from './db/schema';
import { publicKey, publicUrl } from './public-files';

type Bucket = App.Platform['env']['FILES'];

const folders = {
	album_thumbnail: 'album',
	album_logo: 'album',
	photo_thumb: 'photo',
	photo_preview: 'photo'
} as const;
const endings = { 'image/jpeg': 'jpg', 'image/png': 'png' } as const;

export type Picture = {
	bytes: Uint8Array;
	mimeType: keyof typeof endings;
	width: number;
	height: number;
	blur?: string;
};

/**
 * Puts a picture where anyone can open it, and returns its row for the `file` table. Insert that in
 * the same batch as whatever uses the picture, and delete the picture by its key when that fails.
 */
export async function storePicture(
	bucket: Bucket,
	kind: keyof typeof folders,
	{ bytes, mimeType, width, height, blur }: Picture,
	uploadedBy: string
) {
	const id = crypto.randomUUID();
	const path = `${folders[kind]}/${id}.${endings[mimeType]}`;
	const key = publicKey(path);
	await bucket.put(key, bytes, { httpMetadata: { contentType: mimeType } });
	return {
		id,
		key,
		url: publicUrl(path),
		kind,
		mimeType,
		size: bytes.byteLength,
		width,
		height,
		blur,
		uploadedBy
	} satisfies typeof file.$inferInsert;
}
