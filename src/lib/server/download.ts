import { getOriginal } from './album';
import type { createDb } from './db';
import { readOriginal } from './storage';

/** Sends a photo's original as a file to save. Undefined when this viewer may not have it. */
export async function downloadPhoto(
	db: ReturnType<typeof createDb>,
	id: string,
	seeHidden: boolean
) {
	const original = await getOriginal(db, id, seeHidden);
	if (!original?.ref) return;
	const body = await readOriginal(original.storage, original.ref);
	return new Response(body, {
		headers: {
			'content-type': original.mimeType,
			'content-disposition': attachment(original.fileName),
			'x-content-type-options': 'nosniff',
			// Access can change, so nobody keeps a copy to hand to the next person.
			'cache-control': 'private, no-store'
		}
	});
}

/** Names the file. Old browsers read the first name, which only has plain letters. */
export function attachment(fileName: string) {
	const plain = fileName.replace(/[^\w .()-]/g, '_');
	const full = encodeURIComponent(fileName.toWellFormed()).replace(
		/['()*]/g,
		(letter) => `%${letter.charCodeAt(0).toString(16).toUpperCase()}`
	);
	return `attachment; filename="${plain}"; filename*=UTF-8''${full}`;
}
