import { local } from './local';
import {
	StorageError,
	type NewOriginal,
	type StorageAccount,
	type StorageProvider
} from './provider';
import { samples } from './samples';

export { StorageError };

/** Add a provider here. Nothing outside this folder checks which one it is. */
const providers: Record<string, StorageProvider> = { sample: samples, local };

export type Storage = StorageAccount & { provider: string };

/** An account together with what its provider can do. */
export function openStorage({ provider: name, ...account }: Storage) {
	if (!Object.hasOwn(providers, name)) throw new StorageError(`No provider: ${name}`);
	const provider = providers[name];
	return {
		upload: (original: NewOriginal) => provider.upload(account, original),
		read: (ref: string) => provider.read(account, ref),
		delete: (ref: string) => provider.delete(account, ref),
		usage: async () => (await provider.usage?.(account)) ?? null
	};
}

export const readOriginal = async (storage: Storage, ref: string) => openStorage(storage).read(ref);
