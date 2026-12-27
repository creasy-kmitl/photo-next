import { expect, test } from 'vitest';
import type { AuthUser } from '../auth';
import { withEnv } from '../env';
import { app } from './index';

const env = {
	DB: {},
	BETTER_AUTH_URL: 'http://localhost:5173',
	BETTER_AUTH_SECRET: 'a-test-only-secret-that-is-long-enough'
} as unknown as App.Platform['env'];

const get = (path: string) =>
	withEnv(env, () => app.handle(new Request(`http://localhost:5173${path}`)));

test('passes /api/auth requests to Better Auth', async () => {
	const response = await get('/api/auth/ok');

	expect(response.status).toBe(200);
	expect(await response.json()).toEqual({ ok: true });
});

test('answers 500, not ok, when the database binding is broken', async () => {
	expect((await get('/api/internal/health')).status).toBe(500);
});

test('says which versions there are when someone asks for another one', async () => {
	for (const path of ['/api/v0/albums', '/api/v99/albums/a', '/api/v99']) {
		const response = await get(path);
		expect(response.status).toBe(404);
		expect(await response.json()).toMatchObject({
			code: 'unknown-api-version',
			detail: 'Use one of these: /api/v1'
		});
	}
	for (const path of ['/api/v1/nothing', '/api/nothing', '/api/version']) {
		const response = await get(path);
		expect(response.status).toBe(404);
		expect(await response.json()).toMatchObject({ code: 'not-found' });
	}
});

test('favorites need someone who is logged in and not suspended', async () => {
	const ask = async (path: string, method: string, user: Partial<AuthUser> | null) => {
		const request = new Request(`http://localhost:5173/api/v1/${path}`, { method });
		const response = await withEnv(env, () => app.handle(request), user as AuthUser | null);
		return [response.status, (await response.json<{ code: string }>()).code];
	};
	const suspended = { id: 'one', role: 'user', suspendedAt: new Date() } as const;
	for (const [path, method] of [
		['photos/a/favorite', 'PUT'],
		['photos/a/favorite', 'DELETE'],
		['albums/a/photos?favorites=true', 'GET']
	]) {
		expect(await ask(path, method, null)).toEqual([401, 'login-needed']);
		expect(await ask(path, method, suspended)).toEqual([403, 'account-suspended']);
	}
});

test('a ZIP needs between one and 100 photos', async () => {
	const ask = async (count: number) =>
		(await get(`/api/v1/albums/a/download?photos=${Array(count).fill('id').join(',')}`)).status;
	expect(await ask(0)).toBe(422);
	expect(await ask(101)).toBe(422);
	// It gets as far as the database, which is not there.
	expect(await ask(100)).toBe(500);
});
