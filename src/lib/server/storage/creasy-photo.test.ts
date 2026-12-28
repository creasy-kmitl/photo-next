import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { withEnv } from '../env';
import { openStorage } from '.';

const asked: string[] = [];
const server = createServer(({ method, url }, answer) => {
	asked.push(`${method} ${url}`);
	answer.statusCode = url === '/f/abc123' ? 200 : 404;
	answer.end('the photo');
});
let env: App.Platform['env'];

beforeAll(async () => {
	await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
	const { port } = server.address() as AddressInfo;
	env = { CREASY_FILE_URL: `http://127.0.0.1:${port}` } as unknown as App.Platform['env'];
});
afterAll(() => void server.close());

const storage = openStorage({
	id: 'old',
	provider: 'creasy-photo',
	accountId: 'a',
	credentials: null
});
const run = <T>(work: () => T) => withEnv(env, work);

test('reads an original at its public address', async () => {
	const body = await run(() => storage.read('abc123'));
	expect(await new Response(body).text()).toBe('the photo');
});

test('says so when the original is gone', async () => {
	await expect(run(() => storage.read('gone'))).rejects.toThrow('404');
});

test('asks for nothing but originals', async () => {
	await expect(run(() => storage.read('../api/files'))).rejects.toThrow('Not an address');
});

test('never deletes an original, because the old site still shows it', async () => {
	asked.length = 0;
	await run(() => storage.delete('abc123'));
	expect(asked).toEqual([]);
});
