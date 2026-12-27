/** The account at the provider that keeps the original. */
export type StorageAccount = {
	/** ID of the `storageConnection`. */
	id: string;
	accountId: string;
	credentials: string | null;
};

export type NewOriginal = {
	/** ID of the album. Each one has a folder of its own. */
	folder: string;
	/** ID of the photo. Sending the same one again must not leave two files. */
	id: string;
	name: string;
	type: string;
	size: number;
	body: ReadableStream<Uint8Array>;
};

/** What every storage provider can do. None of it may load a whole file into memory. */
export type StorageProvider = {
	/**
	 * Stores an original, checks that it is there, and returns the provider's ID for it. When this
	 * fails, or `body` does, nothing may be left behind.
	 */
	upload(account: StorageAccount, original: NewOriginal): Promise<string>;
	/** Opens an original by the ID the provider gave it. */
	read(account: StorageAccount, ref: string): Promise<ReadableStream<Uint8Array>>;
	/** Deletes an original for good. One that is gone already is fine. */
	delete(account: StorageAccount, ref: string): Promise<void>;
	/**
	 * Makes the first download of a new original as fast as the later ones. Only for a provider where
	 * it is slow. Can take a minute.
	 */
	warmUp?(account: StorageAccount, ref: string): Promise<void>;
	/** Bytes in the account, for a provider that can tell. Includes files that are not ours. */
	usage?(account: StorageAccount): Promise<{ used: number; total: number }>;
};

/** The provider could not store, hand over or delete the file. */
export class StorageError extends Error {
	override name = 'StorageError';
}

/** Nothing works until the owner of the account connects it again. */
export class StorageDisconnected extends StorageError {}

/** The file does not fit in the account. */
export class StorageFull extends StorageError {}
