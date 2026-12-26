import { samples } from './samples';

/** The account at the provider that keeps the original. */
export type StorageAccount = { accountId: string; credentials: string | null };

/** What every storage provider can do. Uploading and the rest of the design doc's list come later. */
export type StorageProvider = {
	/** Opens an original by the ID the provider gave it. Never loads the whole file into memory. */
	read(account: StorageAccount, ref: string): Promise<ReadableStream>;
};

/** The provider could not hand over the file. */
export class StorageError extends Error {
	override name = 'StorageError';
}

/** Add a provider here. Nothing outside this folder checks which one it is. */
const providers: Record<string, StorageProvider> = { sample: samples };

export async function readOriginal(
	{ provider, ...account }: StorageAccount & { provider: string },
	ref: string
) {
	if (!Object.hasOwn(providers, provider)) throw new StorageError(`No provider: ${provider}`);
	return providers[provider].read(account, ref);
}
