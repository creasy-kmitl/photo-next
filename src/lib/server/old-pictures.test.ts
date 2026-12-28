import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { openLocalD1 } from '../../../scripts/local-d1';
import { createDb } from './db';
import { file, user } from './db/schema';
import { fetchOldPicture } from './old-pictures';

let d1: Awaited<ReturnType<typeof openLocalD1>>;
let env: Parameters<typeof fetchOldPicture>[0];
const asked: string[] = [];
const stored = new Map<string, ArrayBuffer>();
const server = createServer(({ url }, answer) => {
	asked.push(url!);
	answer.statusCode = url === '/f/gone' ? 404 : 200;
	answer.end('picture');
});

beforeAll(async () => {
	d1 = await openLocalD1();
	await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
	const { port } = server.address() as AddressInfo;
	env = {
		DB: d1.DB,
		CREASY_FILE_URL: `http://127.0.0.1:${port}`,
		FILES: {
			put: (key: string, bytes: ArrayBuffer) => Promise.resolve(stored.set(key, bytes)),
			get: (key: string) => {
				const bytes = stored.get(key);
				return Promise.resolve(
					bytes && { body: new Blob([bytes]).stream(), size: bytes.byteLength, httpEtag: '"a"' }
				);
			}
		}
	} as unknown as typeof env;
	const db = createDb(d1.DB);
	await db.insert(user).values({ id: 'u1', name: 'A', email: 'a@example.com' });
	const row = (name: string, size: number) => ({
		id: name,
		key: `public/photo/old-${name}.webp`,
		url: `/files/photo/old-${name}.webp`,
		kind: 'photo_thumb' as const,
		mimeType: 'image/webp',
		size,
		uploadedBy: 'u1'
	});
	await db.insert(file).values([row('abc', 7), row('gone', 7), row('cut', 9)]);
}, 30_000);
afterAll(async () => {
	server.close();
	await d1.close();
});
beforeEach(() => {
	asked.length = 0;
	stored.clear();
});

test('brings an imported picture into our storage', async () => {
	const answer = await fetchOldPicture(env, 'photo/old-abc.webp');

	expect(await answer?.text()).toBe('picture');
	expect([...stored.keys()]).toEqual(['public/photo/old-abc.webp']);
});

test('fetches nothing that was not imported', async () => {
	expect(await fetchOldPicture(env, 'photo/old-other.webp')).toBeUndefined();
	expect(await fetchOldPicture(env, 'photo/abc.webp')).toBeUndefined();
	expect(await fetchOldPicture(env, 'photo/old-../x.webp')).toBeUndefined();
	expect(asked).toEqual([]);
});

test('keeps nothing that is missing or cut short', async () => {
	expect(await fetchOldPicture(env, 'photo/old-gone.webp')).toBeUndefined();
	expect(await fetchOldPicture(env, 'photo/old-cut.webp')).toBeUndefined();
	expect(stored.size).toBe(0);
});
