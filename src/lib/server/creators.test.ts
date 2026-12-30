/* oxlint-disable typescript/no-unsafe-argument, typescript/no-unsafe-assignment, typescript/no-unsafe-call, typescript/no-unsafe-member-access, typescript/no-unsafe-return -- the tests check what is in the answers */
import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { openLocalD1 } from '../../../scripts/local-d1';
import { app } from './api';
import type { AuthUser } from './auth';
import { createDb } from './db';
import * as schema from './db/schema';
import { withEnv } from './env';

let d1: Awaited<ReturnType<typeof openLocalD1>>;
let db: ReturnType<typeof createDb>;
type Mail = { to: string; subject: string; text: string; html: string };
let mails: Mail[] = [];
let brokenMail = false;
const EMAIL = {
	send: (mail: Mail) =>
		brokenMail ? Promise.reject(new Error('No')) : Promise.resolve(void mails.push(mail))
};
const FILES = {
	put: async (_: string, body: BodyInit) => ({
		size: (await new Response(body).arrayBuffer()).byteLength
	}),
	delete: () => Promise.resolve()
};
const FACES = { list: () => Promise.resolve({ objects: [], truncated: false }) };

const { user } = schema;
const person = async (id: string) =>
	(await db.select().from(user).where(eq(user.id, id)))[0] as AuthUser & {
		albumLimit: number | null;
	};

/** Sends a request as this person, as they are in the database now, and waits for the emails. */
async function ask(
	as: string | null,
	method: string,
	path: string,
	json?: unknown,
	init: RequestInit = {}
) {
	const url = 'http://localhost:5179';
	const env = { DB: d1.DB, FILES, FACES, EMAIL, BETTER_AUTH_URL: url };
	const request = new Request(`${url}/api/${path}`, {
		method,
		...init,
		...(json !== undefined && {
			body: JSON.stringify(json),
			headers: { 'content-type': 'application/json' }
		})
	});
	const work: Promise<unknown>[] = [];
	const response = await withEnv(
		env as unknown as App.Platform['env'],
		() => app.handle(request),
		as === null ? null : await person(as),
		(more) => void work.push(more)
	);
	const text = await response.text();
	await Promise.all(work);
	return { status: response.status, body: text.startsWith('{') ? JSON.parse(text) : null };
}

beforeAll(async () => {
	vi.spyOn(console, 'error').mockImplementation(() => undefined);
	d1 = await openLocalD1();
	db = createDb(d1.DB);
}, 30_000);
afterAll(async () => {
	vi.restoreAllMocks();
	await d1.close();
});
beforeEach(async () => {
	mails = [];
	brokenMail = false;
	for (const table of [
		schema.creatorRequest,
		schema.albumHelper,
		schema.roleChange,
		schema.albumPhoto,
		schema.photo,
		schema.album,
		schema.storageConnection,
		schema.file,
		user
	])
		await db.delete(table);
	const people = [
		['boss', 'super_admin', 'boss@example.com'],
		['nid', 'admin', 'nid@example.com'],
		['ton', 'staff', 'ton@example.com'],
		['kla', 'creator', 'kla@kmitl.ac.th'],
		['mai', 'user', 'Mai@kmitl.ac.th'],
		['fah', 'user', 'fah@gmail.com']
	] as const;
	await db.insert(user).values(
		people.map(([id, role, email]) => ({
			id,
			name: `Name ${id}`,
			email,
			emailVerified: true,
			username: id,
			role
		}))
	);
});

const make = (as: string, name = 'One') => ask(as, 'POST', 'v1/albums', { name, storage: 'local' });
const invite = (as: string, album: string, who: string) =>
	ask(as, 'POST', `internal/albums/${album}/helpers`, { who });
const upload = (as: string, album: string, content: string) =>
	ask(
		as,
		'POST',
		`v1/albums/${album}/photos?name=a.jpg&checksum=${createHash('sha256').update(content).digest('hex')}`,
		undefined,
		{
			body: content,
			headers: { 'content-type': 'image/jpeg', 'content-length': String(content.length) }
		}
	);
const wish = { team: 'Photo club', purpose: 'Open house', albums: 2 };
const send = (as: string | null, more: object = {}) =>
	ask(as, 'POST', 'internal/creator-request', { ...wish, ...more });
const waiting = async () => (await ask('nid', 'GET', 'internal/creator-requests')).body.requests;
const approve = (as: string, id: string, albums = 2) =>
	ask(as, 'POST', `internal/creator-requests/${id}/approve`, { albums });
const refuse = (as: string, id: string, reason = 'Not now') =>
	ask(as, 'POST', `internal/creator-requests/${id}/refuse`, { reason });

test('creators manage their own album, and nobody else’s', async () => {
	const { id: own } = (await make('kla')).body;
	const { id: other, slug } = (await make('nid', 'Secret')).body;

	expect((await ask('kla', 'PATCH', `v1/albums/${own}`, { visibility: 'publish' })).status).toBe(
		200
	);
	expect((await upload('kla', own, 'a')).status).toBeLessThan(300);
	// A hidden album is like one that does not exist.
	for (const album of [other, slug, 'nothing']) {
		const edit = await ask('kla', 'PATCH', `v1/albums/${album}`, { name: 'Mine' });
		expect([edit.status, edit.body.code]).toEqual([403, 'not-allowed']);
		expect((await ask('kla', 'GET', `v1/albums/${album}`)).status).toBe(404);
		expect((await upload('kla', album, 'b')).status).toBe(403);
	}
	const { albums } = (await ask('kla', 'GET', 'internal/albums')).body;
	expect(albums.map(({ id }: { id: string }) => id)).toEqual([own]);
	expect((await ask('kla', 'DELETE', `internal/albums/${own}`, { name: 'One' })).status).toBe(200);
});

test('only admins open the search by face, which owners can close', async () => {
	const { id } = (await make('kla')).body;
	const set = (as: string, faceSearch: boolean) =>
		ask(as, 'PATCH', `v1/albums/${id}`, { faceSearch });
	expect((await set('kla', true)).status).toBe(403);
	const open = { name: 'Two', storage: 'local', faceSearch: true };
	await db.update(user).set({ albumLimit: 5 }).where(eq(user.id, 'kla'));
	expect((await ask('kla', 'POST', 'v1/albums', open)).status).toBe(403);
	expect((await set('nid', true)).status).toBe(200);
	expect((await set('kla', false)).status).toBe(200);
});

test('someone who is no creator any more keeps the album, but cannot change it', async () => {
	const { id } = (await make('kla')).body;
	await db.update(user).set({ role: 'user' }).where(eq(user.id, 'kla'));
	expect((await ask('kla', 'PATCH', `v1/albums/${id}`, { name: 'Two' })).status).toBe(403);
	expect((await ask('kla', 'GET', `v1/albums/${id}`)).status).toBe(404);
});

test('invites people by username or email, whatever their role is', async () => {
	const { id } = (await make('kla')).body;
	expect((await invite('kla', id, ' @FAH ')).body).toMatchObject({
		owner: { id: 'kla' },
		helpers: [{ id: 'fah' }]
	});
	expect((await invite('kla', id, 'mai@KMITL.ac.th')).body.helpers).toHaveLength(2);
	// Again, and the owner, change nothing.
	await invite('kla', id, 'fah');
	expect((await invite('kla', id, 'kla')).body.helpers).toHaveLength(2);
	// No part of a name, and nothing about who it is.
	for (const who of ['fa', 'Name fah', 'nobody@example.com'])
		expect((await invite('kla', id, who)).body.code).toBe('no-such-person');
	await db.update(user).set({ emailVerified: false }).where(eq(user.id, 'ton'));
	expect((await invite('kla', id, 'ton@example.com')).body.code).toBe('no-such-person');
	expect((await invite('ton', id, 'ton')).status).toBe(403);
});

test('helpers add photos and edit, but do not manage the album', async () => {
	const { id } = (await make('kla')).body;
	expect((await upload('fah', id, 'a')).status).toBe(403);
	await invite('kla', id, 'fah');

	expect((await ask('fah', 'GET', `v1/albums/${id}`)).status).toBe(200);
	expect((await ask('fah', 'GET', `internal/albums/${id}`)).body).toMatchObject({
		canEdit: true,
		canManage: false,
		isHelper: true
	});
	expect((await ask('fah', 'PATCH', `v1/albums/${id}`, { description: 'Hi' })).status).toBe(200);
	for (const change of [{ visibility: 'publish' }, { faceSearch: true }])
		expect((await ask('fah', 'PATCH', `v1/albums/${id}`, change)).status).toBe(403);
	expect((await ask('fah', 'DELETE', `internal/albums/${id}`, { name: 'One' })).status).toBe(403);
	expect((await ask('fah', 'GET', `internal/albums/${id}/helpers`)).status).toBe(403);
	expect((await invite('fah', id, 'mai')).status).toBe(403);
	expect((await make('fah')).status).toBe(403);

	// The photo of the owner stays.
	const { id: theirs } = (await upload('kla', id, 'owner')).body;
	const { id: own } = (await upload('fah', id, 'helper')).body;
	await ask('fah', 'DELETE', `v1/albums/${id}/photos`, { photos: [theirs, own] });
	const left = await db.select({ id: schema.albumPhoto.photoId }).from(schema.albumPhoto);
	expect(left).toEqual([{ id: theirs }]);
	// Someone who also is staff deletes every photo.
	await invite('kla', id, 'ton');
	await ask('ton', 'DELETE', `v1/albums/${id}/photos`, { photos: [theirs] });
	expect(await db.select().from(schema.albumPhoto)).toEqual([]);
});

test('helpers can leave, and owners can take them out', async () => {
	const { id } = (await make('kla')).body;
	for (const who of ['fah', 'mai']) await invite('kla', id, who);
	expect((await ask('fah', 'DELETE', `internal/albums/${id}/helpers/mai`)).status).toBe(403);
	expect((await ask('fah', 'DELETE', `internal/albums/${id}/helpers/fah`)).status).toBe(204);
	expect((await ask('kla', 'DELETE', `internal/albums/${id}/helpers/mai`)).status).toBe(204);
	for (const who of ['fah', 'mai']) expect((await upload(who, id, who)).status).toBe(403);
});

test('a suspended helper can do nothing', async () => {
	const { id } = (await make('kla')).body;
	await invite('kla', id, 'fah');
	await db.update(user).set({ suspendedAt: new Date() }).where(eq(user.id, 'fah'));
	expect((await upload('fah', id, 'a')).body.code).toBe('account-suspended');
	expect((await invite('kla', id, 'fah')).body.code).toBe('no-such-person');
});

test('creators and staff have a number of albums, and admins do not', async () => {
	for (const who of ['kla', 'ton']) {
		expect((await make(who)).status).toBe(201);
		expect((await make(who, 'Two')).body.code).toBe('album-limit');
	}
	for (const name of ['A', 'B', 'C']) expect((await make('nid', name)).status).toBe(201);

	const limit = (as: string, id: string, albums: number) =>
		ask(as, 'PUT', `internal/people/${id}/album-limit`, { albums });
	expect((await limit('ton', 'kla', 5)).status).toBe(403);
	expect((await limit('nid', 'kla', 101)).status).toBe(422);
	expect((await limit('nid', 'kla', 2)).status).toBe(204);
	const { id } = (await make('kla', 'Two')).body;
	expect((await make('kla', 'Three')).status).toBe(409);
	expect((await ask('nid', 'GET', 'internal/people/kla')).body.albums).toEqual({
		made: 2,
		limit: 2,
		canChange: true
	});
	// A deleted album gives its place back.
	await ask('kla', 'DELETE', `internal/albums/${id}`, { name: 'Two' });
	expect((await make('kla', 'Three')).status).toBe(201);
});

test('two albums at the same time do not pass the number', async () => {
	const made = await Promise.all([make('kla', 'A'), make('kla', 'B'), make('kla', 'C')]);
	expect(made.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
	expect(await db.select().from(schema.album)).toHaveLength(1);
});

test('only people of KMITL ask, once at a time', async () => {
	expect((await send(null)).status).toBe(401);
	expect((await send('fah')).body.code).toBe('cannot-ask');
	expect((await send('nid')).body.code).toBe('cannot-ask');
	for (const wrong of [{ albums: 0 }, { albums: 101 }, { team: ' ' }, { purpose: '' }])
		expect((await send('mai', wrong)).status).toBe(422);
	expect((await send('mai')).status).toBe(204);
	expect((await send('mai')).body.code).toBe('request-open');
	for (const email of ['mai@it.kmitl.ac.th', 'mai@notkmitl.ac.th', 'mai@kmitl.ac.th.example.com']) {
		await db.update(user).set({ email }).where(eq(user.id, 'mai'));
		expect((await ask('mai', 'GET', 'internal/creator-request')).body.mayAsk, email).toBe(false);
	}
	await db
		.update(user)
		.set({ email: 'mai@kmitl.ac.th', emailVerified: false })
		.where(eq(user.id, 'mai'));
	expect((await ask('mai', 'GET', 'internal/creator-request')).body.mayAsk).toBe(false);
});

test('a new request sends an email to every super admin', async () => {
	await db.insert(user).values([
		{ id: 'b2', name: 'b2', email: 'b2@example.com', emailVerified: true, role: 'super_admin' },
		{ id: 'b3', name: 'b3', email: 'b3@example.com', emailVerified: false, role: 'super_admin' }
	]);
	await send('mai', { purpose: '<b>Open house</b>' });
	expect(mails.map(({ to }) => to).sort()).toEqual(['b2@example.com', 'boss@example.com']);
	expect(mails[0].text).toContain('Photo club');
	expect(mails[0].html).toContain('http://localhost:5179/studio/requests');
	expect(mails[0].html).not.toContain('<b>Open');

	// Without email the request is there all the same.
	brokenMail = true;
	expect((await send('kla', { albums: 3 })).status).toBe(204);
	expect(await waiting()).toHaveLength(2);
});

test('approving makes someone a creator with that many albums', async () => {
	await send('mai');
	const [{ id, person: asker }] = await waiting();
	expect(asker).toMatchObject({ id: 'mai', role: 'user', made: 0 });
	expect((await approve('ton', id)).status).toBe(403);
	expect((await approve('nid', 'nothing')).status).toBe(404);
	expect((await approve('nid', id, 1)).status).toBe(204);
	expect(await person('mai')).toMatchObject({ role: 'creator', albumLimit: 1 });
	expect((await ask('nid', 'GET', 'internal/people/mai')).body.history).toMatchObject([
		{ kind: 'role', from: 'user', to: 'creator', by: 'Name nid' }
	]);
	expect((await ask('mai', 'GET', 'internal/creator-request')).body).toMatchObject({
		mayAsk: true,
		albums: { made: 0, limit: 1 },
		last: { status: 'approved' }
	});

	// Later they ask for more, and stay a creator.
	expect((await send('mai', { albums: 1 })).body.code).toBe('not-more');
	expect((await send('mai', { albums: 4 })).status).toBe(204);
	const [more] = await waiting();
	await approve('nid', more.id, 4);
	expect(await person('mai')).toMatchObject({ role: 'creator', albumLimit: 4 });
	expect(await db.select().from(schema.roleChange)).toHaveLength(1);
});

test('refusing changes nothing for the person, who reads why and may ask again', async () => {
	await send('mai');
	const [{ id }] = await waiting();
	expect((await refuse('nid', id, ' ')).status).toBe(422);
	expect((await refuse('nid', id)).status).toBe(204);
	expect((await person('mai')).role).toBe('user');
	expect((await ask('mai', 'GET', 'internal/creator-request')).body.last).toMatchObject({
		status: 'rejected',
		answer: 'Not now'
	});
	expect((await send('mai')).status).toBe(204);
});

test('two admins at once leave one answer', async () => {
	await send('mai');
	const [{ id }] = await waiting();
	const answers = await Promise.all([approve('nid', id), refuse('boss', id), approve('boss', id)]);
	expect(answers.map(({ status }) => status).sort()).toEqual([204, 409, 409]);
	const [{ status }] = await db.select().from(schema.creatorRequest);
	expect((await person('mai')).role).toBe(status === 'approved' ? 'creator' : 'user');
});

test('a request of someone who was suspended does not wait', async () => {
	await send('mai');
	const [{ id }] = await waiting();
	await db.update(user).set({ suspendedAt: new Date() }).where(eq(user.id, 'mai'));
	expect(await waiting()).toEqual([]);
	expect((await approve('nid', id)).body.code).toBe('person-changed');
	expect((await person('mai')).role).toBe('user');
});
