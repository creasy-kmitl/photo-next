import { creasyFile } from './creasy-file';
import { creasyPhoto } from './creasy-photo';
import { local } from './local';
import {
	StorageDisconnected,
	StorageError,
	StorageFull,
	type NewOriginal,
	type StorageAccount,
	type StorageProvider
} from './provider';
import { samples } from './samples';

export { StorageDisconnected, StorageError, StorageFull };

/** Add a provider here. Nothing outside this folder checks which one it is. */
const providers: Record<string, StorageProvider> = {
	sample: samples,
	local,
	'creasy-file': creasyFile,
	'creasy-photo': creasyPhoto
};

export type Storage = StorageAccount & { provider: string };

/** An account together with what its provider can do. */
export function openStorage({ provider: name, ...account }: Storage) {
	if (!Object.hasOwn(providers, name)) throw new StorageError(`No provider: ${name}`);
	const provider = providers[name];
	return {
		upload: (original: NewOriginal) => provider.upload(account, original),
		read: (ref: string) => provider.read(account, ref),
		delete: (ref: string) => provider.delete(account, ref),
		warmUp: async (ref: string) => provider.warmUp?.(account, ref),
		usage: async () => (await provider.usage?.(account)) ?? null
	};
}

/** How full an account is. Null when its provider does not say, or cannot be reached now. */
export const storageUsage = (storage: Storage) =>
	openStorage(storage)
		.usage()
		.catch((error: unknown) => {
			if (!(error instanceof StorageError)) throw error;
			console.error(error);
			return null;
		});

export const readOriginal = async (storage: Storage, ref: string) => openStorage(storage).read(ref);
