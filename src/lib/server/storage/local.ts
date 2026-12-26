import { getEnv } from '../env';
import { StorageError, type StorageProvider } from './provider';

/** Whether the app runs on this computer, and not on Cloudflare. */
export const isLocal = () => new URL(getEnv().BETTER_AUTH_URL).hostname === 'localhost';

const bucket = () => {
	if (!isLocal()) throw new StorageError('This storage only works on this computer');
	return getEnv().FILES;
};
const folder = (accountId: string) => `originals/${accountId}/`;

/** Keeps originals in the local R2, in place of a real account at a provider. */
export const local: StorageProvider = {
	async upload({ accountId }, { folder: album, id, type, size, body }) {
		const ref = `${folder(accountId)}${album}/${id}`;
		// R2 only takes a stream when it knows how long it is.
		const { readable, writable } = new FixedLengthStream(size);
		const [stored] = await Promise.all([
			bucket().put(ref, readable, { httpMetadata: { contentType: type } }),
			body.pipeTo(writable)
		]);
		if (stored?.size !== size) throw new StorageError(`Not stored: ${ref}`);
		return ref;
	},
	async read(_, ref) {
		const found = await bucket().get(ref);
		if (!found) throw new StorageError(`Missing: ${ref}`);
		return found.body;
	},
	delete: (_, ref) => bucket().delete(ref),
	async usage({ accountId }) {
		let used = 0;
		let cursor: string | undefined;
		do {
			const page = await bucket().list({ prefix: folder(accountId), cursor });
			for (const { size } of page.objects) used += size;
			cursor = page.truncated ? page.cursor : undefined;
		} while (cursor);
		return { used, total: 5 * 1024 ** 3 };
	}
};
