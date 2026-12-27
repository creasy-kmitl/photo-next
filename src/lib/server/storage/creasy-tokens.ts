import { symmetricDecrypt, symmetricEncrypt } from 'better-auth/crypto';
import { and, eq, isNull, lt, or } from 'drizzle-orm';
import { createDb } from '../db';
import { storageConnection } from '../db/schema';
import { finish, getEnv } from '../env';
import { StorageDisconnected, StorageError, type StorageAccount } from './provider';

const second = 1000;
const minute = 60 * second;

const longestRequest = 15 * second;
/** Longer than a renewal can take, so that nobody else starts one with the same token. */
const lockFor = 2 * longestRequest;

/** What `storageConnection.credentials` holds, encrypted. */
type Tokens = { access: string; refresh: string; expiresAt: number };

export type TokenAnswer = {
	access_token: string;
	refresh_token?: string;
	id_token?: string;
	expires_in?: number;
	scope?: string;
};

/** Creasy does not take this code or token, and will not later either. */
export class Refused extends StorageError {}

export const encrypt = (data: unknown) =>
	symmetricEncrypt({ key: getEnv().BETTER_AUTH_SECRET, data: JSON.stringify(data) });
export const decrypt = async <T>(data: string) =>
	JSON.parse(await symmetricDecrypt({ key: getEnv().BETTER_AUTH_SECRET, data })) as T;

type Endpoints = {
	issuer: string;
	authorization_endpoint: string;
	token_endpoint: string;
	revocation_endpoint?: string;
};
const known = new Map<string, Endpoints>();

/** The addresses of Creasy's login service. */
export async function endpoints() {
	const url = getEnv().CREASY_DISCOVERY_URL;
	let found = known.get(url);
	if (!found) {
		const answer = await fetch(url, { signal: AbortSignal.timeout(longestRequest) });
		if (!answer.ok) throw new StorageError(`Creasy's settings answered ${answer.status}`);
		found = await answer.json<Endpoints>();
		known.set(url, found);
	}
	return found;
}

export async function requestTokens(values: Record<string, string>) {
	const { CREASY_CLIENT_ID, CREASY_CLIENT_SECRET, CREASY_FILE_URL } = getEnv();
	const { token_endpoint } = await endpoints();
	const answer = await fetch(token_endpoint, {
		method: 'POST',
		body: new URLSearchParams({
			client_id: CREASY_CLIENT_ID,
			client_secret: CREASY_CLIENT_SECRET,
			// Without it, also when renewing, the token does not work at Creasy File.
			resource: CREASY_FILE_URL,
			...values
		}),
		signal: AbortSignal.timeout(longestRequest)
	});
	if (answer.ok) return answer.json<TokenAnswer>();
	const { error } = await answer.json<{ error?: string }>().catch(() => ({ error: undefined }));
	const text = `Creasy gave no token: ${answer.status} ${error ?? ''}`;
	throw error === 'invalid_grant' ? new Refused(text) : new StorageError(text);
}

/** Tells Creasy that this site gives up its access, so that a copy of the tokens is worth nothing. */
export async function revoke(credentials: string) {
	const { refresh } = await decrypt<Tokens>(credentials);
	const { CREASY_CLIENT_ID, CREASY_CLIENT_SECRET } = getEnv();
	const { revocation_endpoint } = await endpoints();
	if (!revocation_endpoint) return;
	const answer = await fetch(revocation_endpoint, {
		method: 'POST',
		body: new URLSearchParams({
			client_id: CREASY_CLIENT_ID,
			client_secret: CREASY_CLIENT_SECRET,
			token: refresh,
			token_type_hint: 'refresh_token'
		}),
		signal: AbortSignal.timeout(longestRequest)
	});
	if (!answer.ok) throw new StorageError(`Creasy did not revoke the token: ${answer.status}`);
}

/** The new value of `storageConnection.credentials`. */
export function toCredentials(answer: TokenAnswer) {
	if (!answer.refresh_token) throw new StorageError('Creasy gave no token for renewing');
	return encrypt({
		access: answer.access_token,
		refresh: answer.refresh_token,
		expiresAt: Date.now() + (answer.expires_in ?? 0) * second
	} satisfies Tokens);
}

/** They cannot be read any more once the secret of this site has changed. Then people connect again. */
async function readTokens(id: string, credentials: string) {
	try {
		return await decrypt<Tokens>(credentials);
	} catch {
		await createDb(getEnv().DB)
			.update(storageConnection)
			.set({ credentials: null, status: 'reconnect', refreshLockUntil: null })
			.where(and(eq(storageConnection.id, id), eq(storageConnection.credentials, credentials)));
		throw new StorageDisconnected('The saved tokens cannot be read');
	}
}

/** A token for Creasy File that works for at least this long. */
export async function accessToken({ id, credentials }: StorageAccount, atLeast = minute) {
	if (!credentials) throw new StorageDisconnected('Creasy File is not connected');
	const { access, expiresAt } = await readTokens(id, credentials);
	return expiresAt - Date.now() > atLeast ? access : finish(renew(id, atLeast));
}

/**
 * Each token can be renewed once. Doing it twice makes Creasy cut the whole connection, so one
 * request renews it and the others wait for the result.
 */
async function renew(id: string, atLeast: number) {
	const db = createDb(getEnv().DB);
	const { credentials, refreshLockUntil } = storageConnection;
	const giveUp = Date.now() + lockFor + 5 * second;
	while (Date.now() < giveUp) {
		const [row] = await db
			.select({ old: credentials })
			.from(storageConnection)
			.where(eq(storageConnection.id, id));
		if (!row?.old) throw new StorageDisconnected('Creasy File is not connected');
		const { access, refresh, expiresAt } = await readTokens(id, row.old);
		if (expiresAt - Date.now() > atLeast) return access;

		// Someone may connect the account again in the meantime. Their tokens stay.
		const unchanged = and(eq(storageConnection.id, id), eq(credentials, row.old));
		const now = new Date();
		const [mine] = await db
			.update(storageConnection)
			.set({ refreshLockUntil: new Date(now.getTime() + lockFor) })
			.where(and(unchanged, or(isNull(refreshLockUntil), lt(refreshLockUntil, now))))
			.returning({ id: storageConnection.id });
		if (!mine) {
			await new Promise((done) => setTimeout(done, 300));
			continue;
		}
		try {
			const answer = await requestTokens({ grant_type: 'refresh_token', refresh_token: refresh });
			await db
				.update(storageConnection)
				.set({ credentials: await toCredentials(answer), refreshLockUntil: null })
				.where(unchanged);
			return answer.access_token;
		} catch (error) {
			const refused = error instanceof Refused;
			await db
				.update(storageConnection)
				.set({
					refreshLockUntil: null,
					...(refused && { credentials: null, status: 'reconnect' as const })
				})
				.where(unchanged);
			throw refused ? new StorageDisconnected(error.message) : error;
		}
	}
	throw new StorageError('Another request took too long to renew the token');
}
