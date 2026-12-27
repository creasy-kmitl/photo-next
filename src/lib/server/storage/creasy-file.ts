import { getEnv } from '../env';
import { accessToken } from './creasy-tokens';
import { StorageError, StorageFull, type StorageAccount, type StorageProvider } from './provider';

/** Creasy File checks the token again once it has the whole file, so it must outlast a slow upload. */
const longestUpload = 10 * 60 * 1000;
const longestAnswer = 30 * 1000;
const longestWarmUp = 5 * 60 * 1000;

const extensions: Record<string, string> = {
	'image/jpeg': 'jpg',
	'image/png': 'png',
	'image/webp': 'webp',
	'image/heic': 'heic',
	'image/heif': 'heif'
};

/** Sends a request, and turns a refusal into an error. */
async function call(
	account: StorageAccount,
	path: string,
	init: RequestInit = {},
	atLeast?: number
) {
	const token = await accessToken(account, atLeast);
	const headers = new Headers(init.headers);
	headers.set('authorization', `Bearer ${token}`);
	const answer = await fetch(new URL(path, getEnv().CREASY_FILE_URL), { ...init, headers }).catch(
		(cause: unknown) => {
			throw new StorageError('Creasy File cannot be reached', { cause });
		}
	);
	if (answer.ok) return answer;
	const text = await answer.text().catch(() => '');
	// A full account has no code of its own here, only this text.
	const full =
		(answer.status === 409 || answer.status === 413) &&
		/storage_limit|storage has hit its limit|storage is full/.test(text);
	const message = `Creasy File answered ${answer.status}: ${text.slice(0, 200)}`;
	throw full ? new StorageFull(message) : new Refusal(message, answer.status);
}

class Refusal extends StorageError {
	constructor(
		message: string,
		readonly status: number
	) {
		super(message);
	}
}

const quick = () => ({ signal: AbortSignal.timeout(longestAnswer) });

const remove = (account: StorageAccount, key: string) =>
	call(account, '/api/files', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ op: 'delete', key }),
		...quick()
	});

/** Whether the owner sees the file at Creasy File. What is not listed does not count as space in use. */
async function isListed(account: StorageAccount, name: string) {
	// The newest come first.
	const answer = await call(account, '/api/apps/files?limit=200', quick());
	const { items } = await answer.json<{ items: { name: string }[] }>();
	return items.some((item) => item.name === name);
}

/** Tells how long the file is, where the platform can. */
const measured = (body: ReadableStream<Uint8Array>, size: number) =>
	'FixedLengthStream' in globalThis
		? body.pipeThrough(new FixedLengthStream(size) as TransformStream<Uint8Array, Uint8Array>)
		: body;

/** Keeps originals in the person's own Creasy File, where the site has a folder and sees no other. */
export const creasyFile: StorageProvider = {
	async upload(account, { folder, id, type, size, body }) {
		const name = `${id}.${extensions[type] ?? 'bin'}`;
		const key = `${folder}/${name}`;
		let maybeStored = false;
		try {
			const answer = await call(
				account,
				`/api/files?${new URLSearchParams({ op: 'upload', key })}`,
				{
					method: 'PUT',
					headers: { 'content-type': type },
					body: measured(body, size),
					// Node needs it for a stream.
					duplex: 'half'
				} as RequestInit,
				longestUpload
			);
			maybeStored = true;
			const { file } = await answer.json<{ file?: { size: number } }>();
			if (file?.size !== size) throw new StorageError(`Not stored whole: ${key}`);
			// It answers that all is well even when it could not list the file.
			if (!(await isListed(account, name))) throw new StorageError(`Not listed: ${key}`);
			return key;
		} catch (error) {
			const refused =
				error instanceof StorageFull || (error instanceof Refusal && error.status < 500);
			if (maybeStored || !refused) await remove(account, key).catch(() => undefined);
			throw error;
		}
	},
	async read(account, key) {
		const { body } = await call(
			account,
			`/api/files?${new URLSearchParams({ op: 'download', key })}`
		);
		if (!body) throw new StorageError(`Empty: ${key}`);
		return body;
	},
	async delete(account, key) {
		await remove(account, key).catch((error: unknown) => {
			if (!(error instanceof Refusal && error.status === 404)) throw error;
		});
	},
	/**
	 * Creasy File takes 10 to 40 seconds to hand over a file for the first time, and about one second
	 * after that. Waiting does not help, and neither does asking for a part of the file.
	 */
	async warmUp(account, key) {
		const body = await creasyFile.read(account, key);
		await body.pipeTo(new WritableStream(), { signal: AbortSignal.timeout(longestWarmUp) });
	},
	async usage(account) {
		const answer = await call(account, '/api/apps/usage', quick());
		const { used, limit } = await answer.json<{ used: number; limit: number }>();
		return { used, total: limit };
	}
};
