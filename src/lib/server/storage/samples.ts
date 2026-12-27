import { getEnv } from '../env';
import { local } from './local';
import { StorageError, type StorageProvider } from './provider';

/** Not the address of a drawing, so it was uploaded to a sample album. */
const uploaded = (ref: string) => !ref.startsWith('/samples/');

/** The drawings in samples/, which only a local server has. New photos go where `local` keeps them. */
export const samples: StorageProvider = {
	...local,
	async read(account, ref) {
		if (uploaded(ref)) return local.read(account, ref);
		const url = new URL(ref, getEnv().BETTER_AUTH_URL);
		if (!url.pathname.startsWith('/samples/')) throw new StorageError(`Not a sample: ${ref}`);
		const { ok, body } = await fetch(url);
		if (!ok || !body) throw new StorageError(`Missing sample: ${ref}`);
		return body;
	},
	// The drawings belong to the project, so they stay.
	delete: async (account, ref) => {
		if (uploaded(ref)) await local.delete(account, ref);
	}
};
