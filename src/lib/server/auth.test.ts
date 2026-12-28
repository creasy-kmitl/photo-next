import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { openLocalD1 } from '../../../scripts/local-d1';
import {
	approve,
	cancel,
	client,
	people,
	startFakeCreasy,
	type Profile
} from '../../../tests/support/fake-creasy';
import { createAuth } from './auth';
import { createDb } from './db';
import { account, user } from './db/schema';
import { promoteFirstSuperAdmin } from './super-admin';

const site = 'http://localhost:5173';
const page = `${site}/album/a?section=stage`;

let d1: Awaited<ReturnType<typeof openLocalD1>>;
let creasy: Awaited<ReturnType<typeof startFakeCreasy>>;
let env: App.Platform['env'];

beforeAll(async () => {
	[d1, creasy] = await Promise.all([openLocalD1(), startFakeCreasy()]);
}, 30_000);
afterAll(async () => {
	creasy.close();
	await d1.close();
});
beforeEach(async () => {
	await createDb(d1.DB).delete(user);
	env = {
		DB: d1.DB,
		BETTER_AUTH_URL: site,
		BETTER_AUTH_SECRET: 'a-test-only-secret-that-is-long-enough',
		GOOGLE_CLIENT_ID: 'google-client',
		GOOGLE_CLIENT_SECRET: 'google-secret',
		CREASY_CLIENT_ID: client.id,
		CREASY_CLIENT_SECRET: client.secret,
		CREASY_DISCOVERY_URL: `${creasy.issuer}/.well-known/openid-configuration`,
		SUPER_ADMIN_EMAIL: ''
	} as unknown as App.Platform['env'];
});

const cookiesOf = (response: Response) =>
	response.headers
		.getSetCookie()
		.map((cookie) => cookie.split(';')[0])
		// Without a value it takes the cookie away.
		.filter((cookie) => !cookie.endsWith('='))
		.join('; ');

const call = (path: string, init: { cookie?: string; body?: unknown } = {}) =>
	createAuth(env, { creasy: true }).handler(
		new Request(new URL(path, `${site}/api/auth/`), {
			method: init.body ? 'POST' : 'GET',
			headers: {
				origin: site,
				'content-type': 'application/json',
				...(init.cookie && { cookie: init.cookie })
			},
			...(init.body !== undefined && { body: JSON.stringify(init.body) })
		})
	);

async function start(provider: 'google' | 'creasy', callbackURL = page) {
	const response = await call('sign-in/social', {
		body: { provider, callbackURL, errorCallbackURL: `${site}/login?returnTo=%2Falbum%2Fa` }
	});
	const { url } = await response.json<{ url?: string }>();
	return { status: response.status, cookie: cookiesOf(response), url: url ? new URL(url) : null };
}

async function login(profile: Profile) {
	const { url, cookie } = await start('creasy');
	const response = await call(approve(url!, creasy.issuer, profile).href, { cookie });
	return { to: response.headers.get('location'), cookie: cookiesOf(response) };
}

const session = async (cookie: string) =>
	createAuth(env).api.getSession({ headers: new Headers({ cookie }) });

const users = () => createDb(d1.DB).select().from(user);

const addGoogleUser = async (email: string, emailVerified: boolean) => {
	const db = createDb(d1.DB);
	await db.batch([
		db.insert(user).values({ id: 'u1', name: 'Google', email, emailVerified }),
		db.insert(account).values({ id: 'a1', userId: 'u1', providerId: 'google', accountId: 'g1' })
	]);
};

test('Creasy login creates a normal user and returns to the page they came from', async () => {
	const { to, cookie } = await login(people.ploy);

	expect(to).toBe(page);
	expect((await session(cookie))?.user).toMatchObject({
		email: people.ploy.email,
		name: people.ploy.name,
		emailVerified: true,
		role: 'user',
		suspendedAt: null
	});
});

test('asks Creasy only for login scopes, with PKCE', async () => {
	const query = (await start('creasy')).url!.searchParams;

	expect(query.get('scope')?.split(' ').sort()).toEqual(['email', 'openid', 'profile']);
	expect(query.get('code_challenge_method')).toBe('S256');
	expect(query.get('redirect_uri')).toBe(`${site}/api/auth/callback/creasy`);
});

test('sends people to Google with the redirect address to register', async () => {
	const { url } = await start('google');

	expect(url!.origin).toBe('https://accounts.google.com');
	expect(url!.searchParams.get('redirect_uri')).toBe(`${site}/api/auth/callback/google`);
});

test('refuses to start a login that returns to another site', async () => {
	expect((await start('creasy', 'https://evil.com/album/a')).status).toBe(403);
});

test('a cancelled login keeps the return address', async () => {
	const { url, cookie } = await start('creasy');
	const response = await call(cancel(url!, creasy.issuer).href, { cookie });

	const to = new URL(response.headers.get('location')!);
	expect(to.origin + to.pathname).toBe(`${site}/login`);
	expect(to.searchParams.get('returnTo')).toBe('/album/a');
	expect(to.searchParams.get('error')).toBe('access_denied');
	expect(await users()).toEqual([]);
});

test('recognises a returning Creasy user by sub after their email changes', async () => {
	await login(people.ploy);
	await login({ ...people.ploy, email: 'new@example.com' });

	expect(await users()).toHaveLength(1);
});

test('logging in again keeps the name and picture that the person chose', async () => {
	const { cookie } = await login(people.ploy);
	const chosen = { name: 'Chosen', image: null, username: 'ploy.photo' };
	await createDb(d1.DB).update(user).set(chosen);
	await login({ ...people.ploy, name: 'From Creasy' });

	expect(await users()).toMatchObject([chosen]);
	expect((await session(cookie))?.user).toMatchObject(chosen);
});

test('the profile cannot be changed past our own checks', async () => {
	const { cookie } = await login(people.ploy);
	const body = { name: 'New', image: 'https://evil.example/pixel' };

	expect((await call('update-user', { cookie, body })).status).toBe(404);
	expect(await users()).toMatchObject([{ name: people.ploy.name, image: null }]);
});

test('merges with a Google account when both emails are verified', async () => {
	await addGoogleUser(people.ploy.email, true);
	const { cookie } = await login(people.ploy);

	expect((await session(cookie))?.user.id).toBe('u1');
	expect(await users()).toHaveLength(1);
});

test('an unverified Creasy email gets its own account and leaves the address free', async () => {
	const { to, cookie } = await login({ ...people.ploy, email_verified: false });
	const first = (await session(cookie))!.user;
	expect(to).toBe(page);
	expect(first.emailVerified).toBe(false);
	expect(first.email).not.toBe(people.ploy.email);

	// The real owner arrives with the same address, verified.
	const owner = await login({ ...people.ploy, sub: 'creasy-owner' });
	const second = (await session(owner.cookie))!.user;
	expect(second).toMatchObject({ email: people.ploy.email, emailVerified: true });
	expect(second.id).not.toBe(first.id);

	// The first person still gets back into their own account.
	const again = await login({ ...people.ploy, email_verified: false });
	expect((await session(again.cookie))?.user.id).toBe(first.id);
});

test('an unverified Creasy email never opens an existing Google account', async () => {
	await addGoogleUser(people.ploy.email, true);
	const { cookie } = await login({ ...people.ploy, email_verified: false });

	expect((await session(cookie))?.user.id).not.toBe('u1');
	expect(await users()).toHaveLength(2);
});

test('does not merge into an account whose own email is unverified', async () => {
	await addGoogleUser(people.ploy.email, false);
	const { to, cookie } = await login(people.ploy);

	expect(new URL(to!).searchParams.get('error')).toBe('account_not_linked');
	expect(await session(cookie)).toBeNull();
	expect(await createDb(d1.DB).select().from(account)).toHaveLength(1);
});

test('never treats an EasyDonate placeholder address as verified', async () => {
	const { cookie } = await login({ ...people.unverified, email_verified: true });

	expect((await session(cookie))?.user.emailVerified).toBe(false);
});

test('makes only the first configured person super admin', async () => {
	env = { ...env, SUPER_ADMIN_EMAIL: 'Ploy@Example.com' };
	const first = await login(people.ploy);
	expect((await session(first.cookie))?.user.role).toBe('super_admin');

	env = { ...env, SUPER_ADMIN_EMAIL: 'second@example.com' };
	const second = await login({ ...people.ploy, sub: 'creasy-9', email: 'second@example.com' });
	expect((await session(second.cookie))?.user.role).toBe('user');
});

test('does not make an unverified email super admin', async () => {
	env = { ...env, SUPER_ADMIN_EMAIL: people.ploy.email };
	const { cookie } = await login({ ...people.ploy, email_verified: false });

	expect((await session(cookie))?.user.role).toBe('user');
});

test('needs a verified email for super admin even when the address matches', async () => {
	const db = createDb(d1.DB);
	await addGoogleUser(people.ploy.email, false);
	await promoteFirstSuperAdmin(db, 'u1', people.ploy.email);
	expect((await users())[0]?.role).toBe('user');

	await db.update(user).set({ emailVerified: true });
	await promoteFirstSuperAdmin(db, 'u1', people.ploy.email);
	expect((await users())[0]?.role).toBe('super_admin');
});

test('people cannot change their own role or suspension', async () => {
	const { cookie } = await login(people.ploy);
	const role = await call('update-user', { cookie, body: { role: 'super_admin' } });
	const suspension = await call('update-user', { cookie, body: { suspendedAt: null } });

	expect([role.status, suspension.status]).toEqual([404, 404]);
	expect((await users())[0]?.role).toBe('user');
});

test('a suspension in the database shows on the very next request', async () => {
	const { cookie } = await login(people.ploy);
	expect((await session(cookie))?.user.suspendedAt).toBeNull();

	const suspendedAt = new Date('2026-12-25T00:00:00Z');
	await createDb(d1.DB).update(user).set({ suspendedAt }).where(eq(user.email, people.ploy.email));

	expect((await session(cookie))?.user.suspendedAt).toEqual(suspendedAt);
});

/** Someone who came with Google links Creasy, which has another email address. */
async function link(profile: Profile) {
	const { cookie } = await login(people.ploy);
	const db = createDb(d1.DB);
	await db.update(account).set({ providerId: 'google', accountId: 'g1' });
	const started = await call('link-social', {
		cookie,
		body: { provider: 'creasy', callbackURL: `${site}/account/sign-in` }
	});
	const { url } = await started.json<{ url: string }>();
	const response = await call(approve(new URL(url), creasy.issuer, profile).href, {
		cookie: `${cookie}; ${cookiesOf(started)}`
	});
	const linked = await db.select({ provider: account.providerId }).from(account);
	return {
		error: new URL(response.headers.get('location')!).searchParams.get('error'),
		linked: linked.map(({ provider }) => provider).sort()
	};
}

test('links an account that has another email address', async () => {
	expect(await link(people.mali)).toEqual({ error: null, linked: ['creasy', 'google'] });
	expect(await users()).toMatchObject([{ email: people.ploy.email, name: people.ploy.name }]);
});

test('does not link an account with an unverified email', async () => {
	expect(await link(people.unverified)).toEqual({
		error: 'unable_to_link_account',
		linked: ['google']
	});
});

test('a passkey can belong to another address than the site, one above it', async () => {
	const domainOf = async (changes: Partial<App.Platform['env']>) => {
		const { handler } = createAuth({ ...env, ...changes });
		const response = await handler(
			new Request(
				`${changes.BETTER_AUTH_URL ?? site}/api/auth/passkey/generate-authenticate-options`
			)
		);
		return (await response.json<{ rpId: string }>()).rpId;
	};
	expect(await domainOf({})).toBe('localhost');
	expect(
		await domainOf({
			BETTER_AUTH_URL: 'https://next.photo.creasy.club',
			PASSKEY_DOMAIN: 'photo.creasy.club'
		})
	).toBe('photo.creasy.club');
});
