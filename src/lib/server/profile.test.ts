import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { openLocalD1 } from '../../../scripts/local-d1';
import { app } from './api';
import type { AuthUser } from './auth';
import { createDb } from './db';
import { file, user } from './db/schema';
import { withEnv } from './env';
import { openPublicFile } from './public-files';

let d1: Awaited<ReturnType<typeof openLocalD1>>;
let db: ReturnType<typeof createDb>;
let stored: Map<string, Uint8Array>;
let bucketFails: boolean;

const bucket = {
	put: (key: string, value: Uint8Array) => Promise.resolve(void stored.set(key, value)),
	delete: (key: string) =>
		bucketFails ? Promise.reject(new Error('R2 is away')) : Promise.resolve(stored.delete(key)),
	get: (key: string) => {
		const body = stored.get(key);
		return Promise.resolve(
			body ? { body, size: body.length, httpEtag: '"1"', httpMetadata: {} } : null
		);
	}
} as unknown as App.Platform['env']['FILES'];

beforeAll(async () => {
	d1 = await openLocalD1();
	db = createDb(d1.DB);
}, 30_000);
afterAll(() => d1.close());
beforeEach(async () => {
	stored = new Map();
	bucketFails = false;
	await db.delete(file);
	await db.delete(user);
	await db.insert(user).values([
		{ id: 'ploy', name: 'Ploy', email: 'ploy@example.com', image: 'https://google.example/ploy' },
		{ id: 'non', name: 'Non', email: 'non@example.com', username: 'non' }
	]);
});

async function send(
	method: string,
	path: string,
	body?: BodyInit,
	headers: Record<string, string> = {},
	as: Partial<AuthUser> | null = { id: 'ploy' }
) {
	const request = new Request(`http://localhost:5173/api/internal/profile${path}`, {
		method,
		body,
		headers
	});
	const env = { DB: d1.DB, FILES: bucket } as unknown as App.Platform['env'];
	const response = await withEnv(env, () => app.handle(request), as as AuthUser | null);
	const text = await response.text();
	return {
		status: response.status,
		body: (text ? JSON.parse(text) : null) as Record<string, unknown> | null
	};
}
const change = (values: object) =>
	send('PATCH', '', JSON.stringify(values), { 'content-type': 'application/json' });
const sendPicture = (picture: Uint8Array<ArrayBuffer>, size = picture.length) =>
	send('PUT', '/picture', picture, {
		'content-type': 'image/jpeg',
		'content-length': String(size)
	});

/** Only the start of a JPEG, with its size. `mark` tells two pictures apart. */
const jpeg = (width: number, height = width, mark = 0) =>
	new Uint8Array([
		...[0xff, 0xd8, 0xff, 0xe0, 0, 4, mark, 0],
		...[0xff, 0xc0, 0, 11, 8, height >> 8, height & 255, width >> 8, width & 255, 1, 0, 0, 0]
	]);

const person = async (id = 'ploy') => (await db.select().from(user).where(eq(user.id, id)))[0];

test('changes only what was sent', async () => {
	expect((await change({ name: '  พลอย ใจดี ' })).status).toBe(204);
	expect(await person()).toMatchObject({ name: 'พลอย ใจดี', username: null });

	expect((await change({ username: 'ploy.photo' })).status).toBe(204);
	expect(await person()).toMatchObject({ name: 'พลอย ใจดี', username: 'ploy.photo' });

	expect((await change({})).status).toBe(204);
	expect(await person('non')).toMatchObject({ name: 'Non', username: 'non' });
});

test('refuses a name or username with the wrong form', async () => {
	for (const values of [
		{ name: '  ' },
		{ name: 'a'.repeat(61) },
		{ username: 'ab' },
		{ username: 'Ploy' },
		{ username: 'ploy.' },
		{ username: 'ad.min' }
	]) {
		expect((await change({ name: 'New', ...values })).status).toBe(422);
	}
	expect(await person()).toMatchObject({ name: 'Ploy', username: null });
});

test('two people cannot have the same username', async () => {
	expect(await change({ name: 'New', username: 'non' })).toMatchObject({
		status: 409,
		body: { code: 'username-taken' }
	});
	expect(await person()).toMatchObject({ name: 'Ploy', username: null });
});

test('tells whether a username is free', async () => {
	const free = async (username: string, id = 'ploy') =>
		(await send('GET', `/username?username=${username}`, undefined, {}, { id })).body?.free;
	expect(await free('ploy')).toBe(true);
	expect(await free('non')).toBe(false);
	expect(await free('non', 'non')).toBe(true);
	expect(await free('admin')).toBe(false);
	expect((await send('GET', '/username?username=NON')).status).toBe(422);
});

test('keeps one uploaded picture, and serves it', async () => {
	const { avatarUrl: first } = (await sendPicture(jpeg(512, 512, 1))).body!;
	expect((await person()).image).toBe(first);
	const { avatarUrl: second } = (await sendPicture(jpeg(512, 512, 2))).body!;
	expect(second).not.toBe(first);

	expect(await db.select({ url: file.url, width: file.width }).from(file)).toEqual([
		{ url: second, width: 512 }
	]);
	expect(stored.size).toBe(1);

	const open = (url: unknown) => openPublicFile(bucket, String(url).replace('/files/', ''));
	expect(await open(first)).toBeUndefined();
	const served = await open(second);
	expect(new Uint8Array(await served!.arrayBuffer())).toEqual(jpeg(512, 512, 2));
	expect(served!.headers.get('x-content-type-options')).toBe('nosniff');
});

test("never touches another person's picture, or private files", async () => {
	await send('PUT', '/picture', jpeg(512), { 'content-length': '21' }, { id: 'non' });
	const before = (await person('non')).image;
	stored.set('originals/a', jpeg(1));

	await sendPicture(jpeg(512));
	await send('DELETE', '/picture');

	expect((await person('non')).image).toBe(before);
	expect(stored.size).toBe(2);
	expect(await openPublicFile(bucket, 'originals/a')).toBeUndefined();
	expect(await openPublicFile(bucket, '../originals/a')).toBeUndefined();
});

test('goes back to the initial', async () => {
	expect((await send('DELETE', '/picture')).status).toBe(204);
	expect((await person()).image).toBeNull();

	await sendPicture(jpeg(512));
	expect((await send('DELETE', '/picture')).status).toBe(204);
	expect((await person()).image).toBeNull();
	expect(stored.size).toBe(0);
	expect(await db.select().from(file)).toEqual([]);
});

test('an old picture that could not be deleted goes with the next change', async () => {
	await sendPicture(jpeg(512));
	bucketFails = true;
	expect((await sendPicture(jpeg(256))).status).toBe(500);
	expect(stored.size).toBe(2);
	bucketFails = false;
	await sendPicture(jpeg(128));
	expect(stored.size).toBe(1);
	expect(await db.select({ width: file.width }).from(file)).toEqual([{ width: 128 }]);
});

test('takes only a small square JPEG', async () => {
	const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>');
	for (const picture of [svg, jpeg(512, 400), jpeg(8), jpeg(2000), new Uint8Array(0)]) {
		expect(await sendPicture(picture)).toMatchObject({
			status: 422,
			body: { code: 'picture-unusable' }
		});
	}
	expect((await sendPicture(jpeg(512), 1_000_001)).status).toBe(413);
	const large = new Uint8Array(1_000_001);
	large.set(jpeg(512));
	expect((await sendPicture(large, 100)).status).toBe(413);
	expect(stored.size).toBe(0);
	expect((await person()).image).toBe('https://google.example/ploy');
});

test('needs someone who is logged in and not suspended', async () => {
	const suspended = { id: 'ploy', suspendedAt: new Date() };
	const json = { 'content-type': 'application/json' };
	for (const [method, path, body, headers] of [
		['GET', '/username?username=free', undefined, {}],
		['PATCH', '', '{"name":"New"}', json],
		['PUT', '/picture', jpeg(512), { 'content-length': '21' }],
		['DELETE', '/picture', undefined, {}]
	] as const) {
		expect((await send(method, path, body, headers, null)).status).toBe(401);
		expect((await send(method, path, body, headers, suspended)).status).toBe(403);
	}
	expect(await person()).toMatchObject({ name: 'Ploy', image: 'https://google.example/ploy' });
});
