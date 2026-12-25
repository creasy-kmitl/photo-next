import { expect, test } from 'vitest';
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
