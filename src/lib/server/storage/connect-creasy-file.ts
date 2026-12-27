import { and, count, eq, notExists } from 'drizzle-orm';
import type { createDb } from '../db';
import { account, album, photo, storageConnection } from '../db/schema';
import { afterwards, getEnv } from '../env';
import { decrypt, encrypt, endpoints, requestTokens, revoke, toCredentials } from './creasy-tokens';
import { StorageError } from './provider';

type Db = ReturnType<typeof createDb>;

export const provider = 'creasy-file';

/** Login uses the same address, because it is the one that is registered at Creasy. */
export const callbackPath = '/api/auth/callback/creasy';

/**
 * Creasy remembers only the permissions that were asked for last, so those of the login are in here
 * too. Without them it would ask people for permission again at their next login.
 */
const scopes = ['openid', 'profile', 'email', 'files.read', 'files.write', 'offline_access'];

/** Kept in the browser, encrypted, while the person is at Creasy. */
type Attempt = { userId: string; state: string; verifier: string; from: ConnectFrom };

/** The pages with a button to connect. People come back to the one they were on. */
export type ConnectFrom = 'account' | 'new-album';

const base64url = (bytes: Uint8Array) =>
	btoa(String.fromCharCode(...bytes))
		.replaceAll('+', '-')
		.replaceAll('/', '_')
		.replace(/=+$/, '');
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

const callback = () => new URL(callbackPath, getEnv().BETTER_AUTH_URL).href;

/** Where to send someone to connect their Creasy File, and what to keep until they are back. */
export async function startConnecting(userId: string, from: ConnectFrom = 'account') {
	const attempt: Attempt = { userId, from, state: random(), verifier: random() };
	const challenge = await crypto.subtle.digest(
		'SHA-256',
		new TextEncoder().encode(attempt.verifier)
	);
	const { CREASY_CLIENT_ID, CREASY_FILE_URL } = getEnv();
	const url = new URL((await endpoints()).authorization_endpoint);
	url.search = new URLSearchParams({
		response_type: 'code',
		client_id: CREASY_CLIENT_ID,
		redirect_uri: callback(),
		scope: scopes.join(' '),
		state: attempt.state,
		code_challenge: base64url(new Uint8Array(challenge)),
		code_challenge_method: 'S256',
		resource: CREASY_FILE_URL
	}).toString();
	return { url: url.href, attempt: await encrypt(attempt) };
}

/** The attempt that this answer from Creasy belongs to. Undefined when it is about something else, such as a login. */
export async function findAttempt(query: URLSearchParams, kept: string | undefined) {
	const attempt = kept && (await decrypt<Attempt>(kept).catch(() => undefined));
	return attempt && attempt.state === query.get('state') ? attempt : undefined;
}

export const connectProblems = ['cancelled', 'other-account', 'failed'] as const;
export type ConnectProblem = (typeof connectProblems)[number];

/** What a token says. It came straight from Creasy, so its signature needs no check. */
function claims(token: string) {
	const [, body] = token.split('.');
	const bytes = Uint8Array.from(atob(body.replaceAll('-', '+').replaceAll('_', '/')), (letter) =>
		letter.charCodeAt(0)
	);
	return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
}

/** Saves the account that the person agreed to at Creasy. Returns what went wrong, if anything did. */
export async function finishConnecting(
	db: Db,
	{ userId, verifier }: Attempt,
	query: URLSearchParams
): Promise<ConnectProblem | undefined> {
	const code = query.get('code');
	if (!code) return query.get('error') === 'access_denied' ? 'cancelled' : 'failed';
	try {
		const { issuer } = await endpoints();
		if ((query.get('iss') ?? issuer) !== issuer) throw new StorageError('Not from Creasy');
		const answer = await requestTokens({
			grant_type: 'authorization_code',
			code,
			redirect_uri: callback(),
			code_verifier: verifier
		});
		const granted = answer.scope?.split(' ') ?? scopes;
		if (!['files.read', 'files.write'].every((scope) => granted.includes(scope)))
			return 'cancelled';
		const { sub } = claims(answer.access_token);
		if (typeof sub !== 'string' || !sub) throw new StorageError('The token names nobody');
		const person = answer.id_token ? claims(answer.id_token) : {};
		const label = person.email_verified ? person.email : person.name;
		return await save(db, userId, {
			accountId: sub,
			accountName: typeof label === 'string' ? label : null,
			credentials: await toCredentials(answer)
		});
	} catch (error) {
		console.error(error);
		return 'failed';
	}
}

async function save(
	db: Db,
	userId: string,
	found: { accountId: string; accountName: string | null; credentials: string }
): Promise<ConnectProblem | undefined> {
	const [[login], [old]] = await Promise.all([
		db
			.select({ accountId: account.accountId })
			.from(account)
			.where(and(eq(account.userId, userId), eq(account.providerId, 'creasy'))),
		db
			.select({ id: storageConnection.id, accountId: storageConnection.accountId })
			.from(storageConnection)
			.where(and(eq(storageConnection.userId, userId), eq(storageConnection.provider, provider)))
	]);
	if (login && login.accountId !== found.accountId) return 'other-account';
	const values = { ...found, status: 'active' as const, refreshLockUntil: null };
	if (!old) {
		await db
			.insert(storageConnection)
			.values({ id: crypto.randomUUID(), userId, provider, ...values });
		return;
	}
	// The photos that are in the old account can only be reached through it.
	if (old.accountId !== found.accountId && (await isUsed(db, old.id))) return 'other-account';
	await db.update(storageConnection).set(values).where(eq(storageConnection.id, old.id));
}

/**
 * Forgets this person's Creasy File and gives up the access to it. What is in it stays there.
 * Returns false when photos or albums still need it.
 */
export async function disconnect(db: Db, userId: string) {
	const mine = and(eq(storageConnection.userId, userId), eq(storageConnection.provider, provider));
	const { id } = storageConnection;
	// In one step, so that nobody can make an album in it between looking and deleting.
	const [gone] = await db
		.delete(storageConnection)
		.where(
			and(
				mine,
				notExists(db.select({ id: album.id }).from(album).where(eq(album.storageConnectionId, id))),
				notExists(db.select({ id: photo.id }).from(photo).where(eq(photo.storageConnectionId, id)))
			)
		)
		.returning({ credentials: storageConnection.credentials });
	if (!gone) return !(await db.select({ id }).from(storageConnection).where(mine)).length;
	const { credentials } = gone;
	if (credentials) afterwards(() => revoke(credentials));
	return true;
}

async function isUsed(db: Db, id: string) {
	const [[{ albums }], [{ photos }]] = await Promise.all([
		db.select({ albums: count() }).from(album).where(eq(album.storageConnectionId, id)),
		db.select({ photos: count() }).from(photo).where(eq(photo.storageConnectionId, id))
	]);
	return albums + photos > 0;
}
