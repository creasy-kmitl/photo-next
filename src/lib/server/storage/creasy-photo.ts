import { getEnv } from '../env';
import { StorageError, type StorageProvider } from './provider';

/**
 * The originals of the site before this one, which stay where that site put them: in the Creasy File
 * of whoever uploaded them, each at a public address. The ID of an original is the end of that
 * address. See `scripts/import-creasy-photo.ts`.
 */
export const creasyPhoto: StorageProvider = {
	upload: () => Promise.reject(new StorageError('New photos go to the storage of their album')),
	async read(_, ref) {
		if (!/^[a-z0-9-]+$/.test(ref)) throw new StorageError(`Not an address: ${ref}`);
		const answer = await fetch(new URL(`/f/${ref}`, getEnv().CREASY_FILE_URL)).catch(
			(cause: unknown) => {
				throw new StorageError('Creasy File cannot be reached', { cause });
			}
		);
		if (!answer.ok || !answer.body)
			throw new StorageError(`Creasy File answered ${answer.status}: ${ref}`);
		return answer.body;
	},
	// The old site still shows them.
	delete: () => Promise.resolve()
};
