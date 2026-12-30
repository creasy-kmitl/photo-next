/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return -- the tests check what is in the answers */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { openLocalD1 } from '../../../scripts/local-d1';
import { app } from './api';
import type { AuthUser } from './auth';
import { createDb } from './db';
import * as schema from './db/schema';
import { withEnv } from './env';

let d1: Awaited<ReturnType<typeof openLocalD1>>;
let db: ReturnType<typeof createDb>;
const deleted: string[] = [];
const bucket = { delete: (key: string) => Promise.resolve(void deleted.push(key)) };

const { user } = schema;
const person = async (id: string) =>
	(await db.select().from(user).where(eq(user.id, id)))[0] as AuthUser & { deletedAt: Date | null };

/** Sends a request as this person, as they are in the database now. */
async function ask(as: string | null, method: string, path: string, json?: unknown) {
	const env = { DB: d1.DB, FILES: bucket } as unknown as App.Platform['env'];
	const request = new Request(`http://localhost:5173/api/internal/${path}`, {
		method,
		...(json !== undefined && {
			body: JSON.stringify(json),
			headers: { 'content-type': 'application/json' }
		})
	});
	const viewer = as === null ? null : await person(as);
	const response = await withEnv(env, () => app.handle(request), viewer);
	const text = await response.text();
	return { status: response.status, body: text ? JSON.parse(text) : null };
}

beforeAll(async () => {
	d1 = await openLocalD1();
	db = createDb(d1.DB);
}, 30_000);
afterAll(() => d1.close());
beforeEach(async () => {
	deleted.length = 0;
	for (const table of [
		schema.roleChange,
		schema.suspension,
		schema.appeal,
		schema.photo,
		schema.album,
		schema.storageConnection,
		schema.file,
		schema.tag,
		schema.category,
		user
	])
		await db.delete(table);
	await db.insert(user).values(
		(
			[
				['boss', 'super_admin'],
				['boss2', 'super_admin'],
				['nid', 'admin'],
				['win', 'admin'],
				['ton', 'staff'],
				['fah', 'user']
			] as const
		).map(([id, role], index) => ({
			id,
			name: `Name ${id}`,
			email: `${id}@example.com`,
			emailVerified: id !== 'fah',
			username: id,
			role,
			createdAt: new Date(1_700_000_000_000 + index)
		}))
	);
});

const setRole = (as: string, id: string, role: string) =>
	ask(as, 'PUT', `people/${id}/role`, { role });
const suspend = (as: string, id: string, reason = 'Because') =>
	ask(as, 'PUT', `people/${id}/suspension`, { reason });
const lift = (as: string, id: string) => ask(as, 'DELETE', `people/${id}/suspension`);
const appeal = (as: string, message = 'Sorry') => ask(as, 'POST', 'profile/appeal', { message });
const refuse = (as: string, id: string) =>
	ask(as, 'POST', `people/${id}/appeal/refuse`, { reason: 'No' });
const show = async (as: string, id: string) => (await ask(as, 'GET', `people/${id}`)).body;
const names = async (as: string, query = '') =>
	(await ask(as, 'GET', `people?${query}`)).body.people.map(({ id }: { id: string }) => id);

test('only admins get in', async () => {
	for (const [method, path, json] of [
		['GET', 'people'],
		['GET', 'people/appeals'],
		['GET', 'people/history'],
		['GET', 'people/fah'],
		['PUT', 'people/fah/role', { role: 'staff' }],
		['PUT', 'people/fah/suspension', { reason: 'a' }],
		['DELETE', 'people/fah/suspension'],
		['POST', 'people/fah/appeal/refuse', { reason: 'a' }],
		['GET', 'labels'],
		['POST', 'labels/tags', { name: 'a' }],
		['PUT', 'labels/tags/a', { name: 'a' }],
		['DELETE', 'labels/tags/a']
	] as const) {
		expect((await ask(null, method, path, json)).status, path).toBe(401);
		expect((await ask('ton', method, path, json)).status, path).toBe(403);
	}
	await suspend('boss', 'nid');
	expect((await ask('nid', 'GET', 'people')).body.code).toBe('account-suspended');
	expect((await person('fah')).role).toBe('user');
});

test('each rank changes only the ranks below, up to just under its own', async () => {
	for (const [as, id, role] of [
		['nid', 'fah', 'admin'],
		['nid', 'win', 'staff'],
		['nid', 'nid', 'staff'],
		['nid', 'boss', 'user'],
		['boss', 'boss2', 'user'],
		['boss', 'boss', 'user'],
		['boss', 'nid', 'super_admin']
	] as const)
		expect((await setRole(as, id, role)).status, `${as} ${id} ${role}`).toBe(403);
	expect((await suspend('nid', 'win')).status).toBe(403);
	expect((await suspend('nid', 'nid')).status).toBe(403);
	expect((await suspend('boss', 'boss2')).status).toBe(403);
	expect((await setRole('nid', 'nobody', 'staff')).status).toBe(404);
	expect((await setRole('nid', 'fah', 'king')).status).toBe(422);

	expect((await setRole('nid', 'fah', 'staff')).status).toBe(204);
	expect((await setRole('boss', 'fah', 'admin')).status).toBe(204);
	expect((await person('fah')).role).toBe('admin');
	expect((await show('nid', 'fah')).roles).toEqual([]);
	expect((await show('boss', 'fah')).roles).toEqual(['user', 'creator', 'staff', 'admin']);
	expect((await show('boss', 'fah')).history).toMatchObject([
		{ kind: 'role', from: 'staff', to: 'admin', by: 'Name boss', person: { id: 'fah' } },
		{ kind: 'role', from: 'user', to: 'staff', by: 'Name nid', reason: null }
	]);
});

test('two admins at once leave one change', async () => {
	const answers = await Promise.all([suspend('nid', 'ton'), suspend('win', 'ton')]);
	expect(answers.map(({ status }) => status).sort()).toEqual([204, 409]);
	expect(await db.$count(schema.suspension)).toBe(1);
	expect((await setRole('nid', 'ton', 'user')).status).toBe(409);
	expect(await db.$count(schema.roleChange)).toBe(0);
});

test('a suspended person reads why, appeals, and gets the role back', async () => {
	expect((await appeal('ton')).body.code).toBe('not-suspended');
	expect((await suspend('nid', 'ton', '  ')).status).toBe(422);
	await suspend('nid', 'ton', ' Because ');
	expect((await show('nid', 'ton')).suspension).toMatchObject({
		reason: 'Because',
		by: 'Name nid',
		appeal: null
	});
	expect((await appeal('ton')).status).toBe(204);
	expect((await appeal('ton')).body.code).toBe('appeal-open');
	expect((await ask('win', 'GET', 'people/appeals')).body).toEqual({ open: 1 });
	expect(await names('win', 'filter=appeals')).toEqual(['ton']);

	expect((await refuse('win', 'ton')).status).toBe(204);
	expect((await refuse('win', 'ton')).status).toBe(409);
	expect((await appeal('ton')).body.code).toBe('appeal-too-soon');
	expect((await show('nid', 'ton')).suspension.appeal).toMatchObject({ open: false, answer: 'No' });
	const longAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
	await db.update(schema.appeal).set({ reviewedAt: longAgo });
	expect((await appeal('ton', 'Again')).status).toBe(204);

	expect((await lift('win', 'ton')).status).toBe(204);
	expect((await lift('win', 'ton')).status).toBe(409);
	expect(await person('ton')).toMatchObject({ suspendedAt: null, role: 'staff' });
	expect((await ask('win', 'GET', 'people/appeals')).body).toEqual({ open: 0 });
	const { history, suspension } = await show('win', 'ton');
	expect(suspension).toBeNull();
	expect(history.map(({ kind }: { kind: string }) => kind).sort()).toEqual([
		'lifted',
		'refused',
		'suspended'
	]);
	for (const { at } of history) expect(at).toMatch(/^20\d\d-.*Z$/);
});

test('an appeal belongs to one suspension, also when the last one ended in the database', async () => {
	await suspend('nid', 'ton');
	await appeal('ton');
	await db.update(user).set({ suspendedAt: null });
	expect((await ask('nid', 'GET', 'people/appeals')).body).toEqual({ open: 0 });
	await new Promise((done) => setTimeout(done, 5));
	await suspend('nid', 'ton');
	expect((await show('nid', 'ton')).suspension.appeal).toBeNull();
	expect((await appeal('ton')).status).toBe(204);

	// Suspended in the database, so nobody wrote down why.
	await db.update(user).set({ suspendedAt: new Date() }).where(eq(user.id, 'fah'));
	expect((await show('nid', 'fah')).suspension).toMatchObject({ reason: null, by: null });
	expect((await lift('nid', 'fah')).status).toBe(204);
});

test('admins do not see appeals that only a super admin can answer', async () => {
	await suspend('boss', 'win');
	await appeal('win');
	expect((await ask('nid', 'GET', 'people/appeals')).body).toEqual({ open: 0 });
	expect((await ask('boss', 'GET', 'people/appeals')).body).toEqual({ open: 1 });
	expect((await refuse('nid', 'win')).status).toBe(403);
	expect(await show('nid', 'win')).toMatchObject({ canSuspend: false, roles: [] });
});

test('finds people, and never by an email that is not verified', async () => {
	expect(await names('nid')).toEqual(['boss2', 'boss', 'win', 'nid', 'ton', 'fah']);
	expect(await names('nid', 'filter=team')).toHaveLength(5);
	expect(await names('nid', 'q=NAME+ton')).toEqual(['ton']);
	expect(await names('nid', 'q=@win')).toEqual(['win']);
	expect(await names('nid', 'q=ton@example')).toEqual(['ton']);
	expect(await names('nid', 'q=fah@example')).toEqual([]);
	expect((await show('nid', 'fah')).email).toBeNull();
	await suspend('nid', 'fah');
	expect(await names('nid', 'filter=suspended')).toEqual(['fah']);
});

test('shows the history of everyone in pages', async () => {
	for (let turn = 0; turn < 16; turn++) {
		await setRole('nid', 'fah', 'staff');
		await setRole('nid', 'fah', 'user');
	}
	const { body } = await ask('nid', 'GET', 'people/history?page=2');
	expect([body.entries.length, body.total, body.pages]).toEqual([2, 32, 2]);
});

async function giveStorage(id: string) {
	await db
		.insert(schema.storageConnection)
		.values({ id: `s-${id}`, userId: id, provider: 'local', accountId: id, credentials: 'secret' });
	await db.insert(schema.album).values({
		id: 'a1',
		slug: 'a1',
		name: 'Album',
		storageConnectionId: `s-${id}`,
		createdBy: id
	});
}
const leave = (id: string, confirm = id) => ask(id, 'DELETE', 'profile', { confirm });

test('deleting an account leaves the photos without a name', async () => {
	await giveStorage('nid');
	await db.batch([
		db.insert(schema.session).values({
			id: 's1',
			userId: 'ton',
			token: 't1',
			expiresAt: new Date(Date.now() + 1e6)
		}),
		db.insert(schema.account).values({
			id: 'c1',
			userId: 'ton',
			providerId: 'google',
			accountId: 'g1'
		}),
		db.insert(schema.file).values({
			id: 'f1',
			key: 'public/avatar/f1.jpg',
			url: '/files/avatar/f1.jpg',
			kind: 'avatar',
			mimeType: 'image/jpeg',
			size: 1,
			uploadedBy: 'ton'
		}),
		db.insert(schema.photo).values({
			id: 'p1',
			storageConnectionId: 's-nid',
			storageRef: 'r',
			checksum: 'x',
			fileName: 'a.jpg',
			mimeType: 'image/jpeg',
			size: 1,
			takenAt: new Date(),
			uploadedBy: 'ton'
		})
	]);
	await setRole('nid', 'ton', 'user');

	expect((await leave('ton', 'Name ton')).body.code).toBe('wrong-word');
	expect((await leave('ton')).status).toBe(204);

	expect(await person('ton')).toMatchObject({
		name: '',
		username: null,
		email: 'ton@deleted.invalid',
		emailVerified: false,
		image: null,
		showCredit: false,
		role: 'user'
	});
	expect(await db.$count(schema.session)).toBe(0);
	expect(await db.$count(schema.account)).toBe(0);
	expect(deleted).toEqual(['public/avatar/f1.jpg']);
	expect(await db.$count(schema.photo)).toBe(1);
	expect(await names('nid')).not.toContain('ton');
	expect((await ask('nid', 'GET', 'people/ton')).status).toBe(404);
	expect((await suspend('nid', 'ton')).status).toBe(404);
	expect((await ask('nid', 'GET', 'people/history')).body.entries).toMatchObject([
		{ person: { name: '' }, by: 'Name nid' }
	]);
});

test('some accounts cannot be deleted', async () => {
	expect((await leave('boss')).body.code).toBe('still-super-admin');
	await giveStorage('nid');
	expect((await leave('nid')).body.code).toBe('storage-in-use');
	await suspend('nid', 'fah');
	expect((await leave('fah')).body.code).toBe('account-suspended');

	await db.delete(schema.album);
	expect((await leave('nid')).status).toBe(204);
	expect(await db.select().from(schema.storageConnection)).toMatchObject([
		{ credentials: null, accountName: null, status: 'disconnected', accountId: 'deleted-s-nid' }
	]);
});

test('hides the name on photos when the person asks for it', async () => {
	expect((await ask('ton', 'PATCH', 'profile', { showCredit: false })).status).toBe(204);
	expect(await person('ton')).toMatchObject({ showCredit: false, name: 'Name ton' });
});

test('categories and tags can be added, renamed and deleted', async () => {
	const add = (kind: string, name: string, nameEn?: string) =>
		ask('nid', 'POST', `labels/${kind}`, { name, nameEn });
	const list = async () => (await ask('nid', 'GET', 'labels')).body;

	const { status, body } = await add('categories', ' กีฬา ', 'Sports');
	expect(status).toBe(201);
	await add('categories', 'ท่องเที่ยว');
	await add('tags', 'C');
	expect((await add('tags', 'c')).body.code).toBe('name-taken');
	// Makes the same slug as C.
	expect((await add('tags', 'C++')).status).toBe(201);
	expect((await add('tags', ' ')).status).toBe(422);
	expect((await add('people', 'a')).status).toBe(422);
	expect(await list()).toMatchObject({
		categories: [
			{ name: 'กีฬา', nameEn: 'Sports', albums: 0 },
			{ name: 'ท่องเที่ยว', nameEn: null }
		],
		tags: [{ name: 'C' }, { name: 'C++' }]
	});

	await giveStorage('nid');
	await db.update(schema.album).set({ categoryId: body.id });
	const at = `labels/categories/${body.id}`;
	expect((await ask('nid', 'PUT', at, { name: 'ท่องเที่ยว' })).status).toBe(409);
	expect((await ask('nid', 'PUT', at, { name: 'กีฬาสี' })).status).toBe(204);
	expect((await list()).categories[0]).toMatchObject({ name: 'กีฬาสี', nameEn: null, albums: 1 });
	expect((await db.select().from(schema.category))[0].slug).toBe('sports');

	expect((await ask('nid', 'DELETE', at)).status).toBe(204);
	expect((await ask('nid', 'DELETE', at)).status).toBe(404);
	expect((await db.select().from(schema.album))[0].categoryId).toBeNull();
});
