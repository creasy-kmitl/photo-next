import { getEnv } from '../env';
import { StorageError, type StorageProvider } from './provider';

/** The drawings in samples/, which only a local server has. Stands in until a real provider exists. */
export const samples: StorageProvider = {
	async read(_, ref) {
		const url = new URL(ref, getEnv().BETTER_AUTH_URL);
		if (!url.pathname.startsWith('/samples/')) throw new StorageError(`Not a sample: ${ref}`);
		const { ok, body } = await fetch(url);
		if (!ok || !body) throw new StorageError(`Missing sample: ${ref}`);
		return body;
	},
	upload: () => Promise.reject(new StorageError('The samples take no new photos')),
	// The drawings belong to the project, so they stay.
	delete: () => Promise.resolve()
};
