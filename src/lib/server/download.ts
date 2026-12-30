import { AsyncLocalStorage } from 'node:async_hooks';
import { localized } from '#lib/localized.js';
import { m } from '#lib/paraglide/messages.js';
import { getLocale } from '#lib/paraglide/runtime.js';
import { getOriginal, getOriginals, type SeeHidden } from './album';
import type { createDb } from './db';
import { openStorage, readOriginal, StorageError } from './storage';
import { zip } from './zip';

/** Sends a photo's original as a file to save. Undefined when this viewer may not have it. */
export async function downloadPhoto(
	db: ReturnType<typeof createDb>,
	id: string,
	seeHidden: SeeHidden
) {
	const original = await getOriginal(db, id, seeHidden);
	if (!original?.ref) return;
	const body = await readOriginal(original.storage, original.ref);
	return send(body, original.mimeType, original.fileName);
}

/** Sends photos of an album as one ZIP. Undefined when this viewer may have none of them. */
export async function downloadPhotos(
	db: ReturnType<typeof createDb>,
	album: string,
	ids: string[],
	seeHidden: SeeHidden
) {
	const found = await getOriginals(db, album, ids, seeHidden);
	if (!found) return;
	// The files are opened while the answer is on its way, when the request is no longer around.
	const read = AsyncLocalStorage.bind(readOriginal);
	const locale = getLocale();
	const body = zip(
		found.originals.map(({ fileName, size, storage, ref }) => ({
			name: fileName,
			size,
			open: async () => {
				if (!ref) throw new StorageError('It was never stored');
				return read(storage, ref);
			}
		})),
		(names) => ({
			name: m.zip_missing_file({}, { locale }),
			text: [m.zip_missing({}, { locale }), '', ...names, ''].join('\r\n')
		})
	);
	return send(body, 'application/zip', `${localized(found.album.name, found.album.nameEn)}.zip`);
}

/** Gets a new photo ready for its first download. Undefined when the album does not have it. */
export async function warmUpPhoto(db: ReturnType<typeof createDb>, album: string, id: string) {
	const found = await getOriginals(db, album, [id], true);
	if (!found) return;
	const [{ storage, ref }] = found.originals;
	if (ref) await openStorage(storage).warmUp(ref);
	return true;
}

const send = (body: ReadableStream, type: string, name: string) =>
	new Response(body, {
		headers: {
			'content-type': type,
			'content-disposition': attachment(name),
			'x-content-type-options': 'nosniff',
			// Access can change, so nobody keeps a copy to hand to the next person.
			'cache-control': 'private, no-store'
		}
	});

/** Names the file. Old browsers read the first name, which only has plain letters. */
export function attachment(fileName: string) {
	const plain = fileName.replace(/[^\w .()-]/g, '_');
	const full = encodeURIComponent(fileName.toWellFormed()).replace(
		/['()*]/g,
		(letter) => `%${letter.charCodeAt(0).toString(16).toUpperCase()}`
	);
	return `attachment; filename="${plain}"; filename*=UTF-8''${full}`;
}
