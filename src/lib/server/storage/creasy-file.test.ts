import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { openLocalD1 } from '../../../../scripts/local-d1';
import {
	approve,
	cancel,
	client,
	people,
	startFakeCreasy,
	type Profile
} from '../../../../tests/support/fake-creasy';
import { createAlbum } from '../album-edit';
import { createDb } from '../db';
import { account, album, photo, storageConnection, user } from '../db/schema';
import { deleteAccount } from '../delete-account';
import { warmUpPhoto } from '../download';
import { withEnv } from '../env';
import { cleanUp } from '../remove';
import { albumStorage, uploadPhoto } from '../upload';
import { openStorage, readOriginal } from '.';
import { storageColumns } from './columns';
import { disconnect, findAttempt, finishConnecting, startConnecting } from './connect-creasy-file';
import { decrypt, encrypt } from './creasy-tokens';
import { ownCreasyFile } from './own';

let d1: Awaited<ReturnType<typeof openLocalD1>>;
let creasy: Awaited<ReturnType<typeof startFakeCreasy>>;
let db: ReturnType<typeof createDb>;
let env: App.Platform['env'];

beforeAll(async () => {
	[d1, creasy] = await Promise.all([openLocalD1(), startFakeCreasy()]);
	db = createDb(d1.DB);
	env = {
		DB: d1.DB,
		// Not localhost, where a stand-in takes the place of an account that is not connected.
		BETTER_AUTH_URL: 'https://photo.example',
		BETTER_AUTH_SECRET: 'a-test-only-secret-that-is-long-enough',
		CREASY_CLIENT_ID: client.id,
		CREASY_CLIENT_SECRET: client.secret,
		CREASY_DISCOVERY_URL: `${creasy.issuer}/.well-known/openid-configuration`,
		CREASY_FILE_URL: creasy.issuer
	} as unknown as App.Platform['env'];
}, 30_000);
afterAll(async () => {
	creasy.close();
	await d1.close();
});
beforeEach(async () => {
	await db.delete(photo);
	await db.delete(album);
	await db.delete(storageConnection);
	await db.delete(user);
	await db.insert(user).values({ id: 'u1', name: 'A', email: 'a@example.com' });
	creasy.files.stored.clear();
	Object.assign(creasy.files, {
		limit: 5 * 1024 ** 3,
		unlisted: false,
		tokenLife: 900,
		renewals: 0,
		revoked: 0,
		downloads: 0
	});
});

const run = <T>(work: () => T) => withEnv(env, work);

async function connect(profile: Profile = people.ploy, answer = approve) {
	const { url, attempt } = await run(() => startConnecting('u1'));
	const query = answer(new URL(url), creasy.issuer, profile).searchParams;
	const found = await run(() => findAttempt(query, attempt));
	return run(() => finishConnecting(db, found!, query));
}

const connection = async () => (await db.select().from(storageConnection))[0];
const storage = async () =>
	(await db.select(storageColumns).from(storageConnection))[0] as Parameters<typeof openStorage>[0];

const newAlbum = async () =>
	(await run(() => createAlbum(db, { name: 'Album', storage: 'creasy-file' }, 'u1'))).id;

const send = (albumId: string, content: string, promised = content) =>
	run(() =>
		uploadPhoto(
			db,
			albumId,
			{
				name: 'a.jpg',
				type: 'image/jpeg',
				size: promised.length,
				checksum: createHash('sha256').update(promised).digest('hex')
			},
			new Blob([content]).stream(),
			'u1'
		)
	);

/** Makes the token old, so that the next use has to renew it. */
async function wearOut() {
	const { id, credentials } = await connection();
	const tokens = await run(() => decrypt<object>(credentials!));
	await db
		.update(storageConnection)
		.set({ credentials: await run(() => encrypt({ ...tokens, expiresAt: 0 })) })
		.where(eq(storageConnection.id, id));
}

test('asks for the file permissions together with those of the login', async () => {
	const { searchParams } = new URL((await run(() => startConnecting('u1'))).url);

	expect(searchParams.get('scope')).toBe(
		'openid profile email files.read files.write offline_access'
	);
	expect(searchParams.get('resource')).toBe(creasy.issuer);
	expect(searchParams.get('code_challenge_method')).toBe('S256');
	expect(searchParams.get('redirect_uri')).toBe('https://photo.example/api/auth/callback/creasy');
});

test('keeps the account and hides its tokens', async () => {
	expect(await connect()).toBeUndefined();

	const saved = await connection();
	expect(saved).toMatchObject({
		userId: 'u1',
		provider: 'creasy-file',
		accountId: people.ploy.sub,
		accountName: people.ploy.email,
		status: 'active'
	});
	expect(saved.credentials).toMatch(/^[0-9a-f]+$/);
});

test('leaves the answer to a login alone', async () => {
	const { attempt } = await run(() => startConnecting('u1'));
	const login = new URLSearchParams({ code: 'x', state: 'of-a-login' });

	expect(await run(() => findAttempt(login, attempt))).toBeUndefined();
	expect(await run(() => findAttempt(login, undefined))).toBeUndefined();
	expect(await run(() => findAttempt(login, 'not-ours'))).toBeUndefined();
});

test('saves nothing when the person says no', async () => {
	const answer: typeof approve = (url, issuer) => cancel(url, issuer);

	expect(await connect(people.ploy, answer)).toBe('cancelled');
	expect(await connection()).toBeUndefined();
});

test('refuses an answer from another service', async () => {
	const answer: typeof approve = (url, _, profile) => approve(url, 'https://evil.example', profile);

	expect(await connect(people.ploy, answer)).toBe('failed');
	expect(await connection()).toBeUndefined();
});

test('takes only the Creasy account that the person logs in with', async () => {
	await db
		.insert(account)
		.values({ id: 'a1', userId: 'u1', providerId: 'creasy', accountId: people.ploy.sub });

	expect(await connect(people.mali)).toBe('other-account');
	expect(await connect(people.ploy)).toBeUndefined();
});

test('changes to another account only while the old one has no albums', async () => {
	await connect(people.ploy);
	expect(await connect(people.mali)).toBeUndefined();
	expect((await connection()).accountId).toBe(people.mali.sub);

	await newAlbum();
	expect(await connect(people.ploy)).toBe('other-account');
	expect((await connection()).accountId).toBe(people.mali.sub);
});

test('gives up the access when it is disconnected, and can be connected again', async () => {
	await connect();
	const later: Promise<unknown>[] = [];
	const end = () =>
		withEnv(
			env,
			() => disconnect(db, 'u1'),
			null,
			(work) => later.push(work)
		);

	expect(await end()).toBe(true);
	await Promise.all(later);
	expect(await connection()).toBeUndefined();
	expect(creasy.files.revoked).toBe(1);
	// Pressing twice is fine.
	expect(await end()).toBe(true);
	expect(await connect(people.mali)).toBeUndefined();
	expect((await connection()).accountId).toBe(people.mali.sub);
});

test('gives up the access when the person deletes their account', async () => {
	await connect();
	const later: Promise<unknown>[] = [];
	const bucket = {} as Parameters<typeof deleteAccount>[1];
	await withEnv(
		env,
		() => deleteAccount(db, bucket, { id: 'u1', role: 'user' }),
		null,
		(work) => later.push(work)
	);
	await Promise.all(later);

	expect((await connection()).credentials).toBeNull();
	expect(creasy.files.revoked).toBe(1);
});

test('is not disconnected while albums or photos need it', async () => {
	await connect();
	const albumId = await newAlbum();
	expect(await run(() => disconnect(db, 'u1'))).toBe(false);
	expect(await run(() => ownCreasyFile(db, 'u1'))).toMatchObject({ albums: 1, inUse: true });

	await send(albumId, 'the photo');
	await db
		.insert(storageConnection)
		.values({ id: 'other', userId: 'u1', provider: 'local', accountId: 'a' });
	await db.update(album).set({ storageConnectionId: 'other' });
	expect(await run(() => disconnect(db, 'u1'))).toBe(false);
	expect(await run(() => ownCreasyFile(db, 'u1'))).toMatchObject({ albums: 0, inUse: true });
	expect(creasy.files.revoked).toBe(0);
});

test('makes albums only for who has connected an account that works', async () => {
	await expect(newAlbum()).rejects.toThrow();
	await connect();
	const id = await newAlbum();

	const [made] = await db.select().from(album).where(eq(album.id, id));
	expect(made.storageConnectionId).toBe((await connection()).id);
	await db.update(storageConnection).set({ status: 'reconnect' });
	await expect(newAlbum()).rejects.toThrow();
});

test('stores a photo in the folder of its album, opens it and deletes it', async () => {
	await connect();
	const albumId = await newAlbum();
	const { id } = (await send(albumId, 'the photo'))!;

	const key = `${albumId}/${id}.jpg`;
	expect([...creasy.files.stored.keys()]).toEqual([`${people.ploy.sub}/${key}`]);
	const [saved] = await db.select().from(photo);
	expect(saved.storageRef).toBe(key);
	const opened = await run(async () => readOriginal(await storage(), key));
	expect(await new Response(opened).text()).toBe('the photo');

	await db.update(photo).set({ status: 'deleting' });
	await run(() => cleanUp(db));
	expect(creasy.files.stored.size).toBe(0);
	expect(await db.select().from(photo)).toEqual([]);
});

test('reads a new original once, so that its first download is fast', async () => {
	await connect();
	const id = await newAlbum();
	const sent = await send(id, 'photo');
	// Not finished yet, so nobody can download it.
	expect(await run(() => warmUpPhoto(db, id, sent!.id))).toBeUndefined();
	await db.update(photo).set({ status: 'ready' });

	expect(await run(() => warmUpPhoto(db, id, sent!.id))).toBe(true);
	expect(creasy.files.downloads).toBe(1);
	expect(await run(() => warmUpPhoto(db, id, 'other'))).toBeUndefined();

	creasy.files.stored.clear();
	await expect(run(() => warmUpPhoto(db, id, sent!.id))).rejects.toThrow('404');
});

test('deleting a file that its owner deleted already is fine', async () => {
	await connect();

	await expect(
		run(async () => openStorage(await storage()).delete('gone/gone.jpg'))
	).resolves.toBeUndefined();
});

test('leaves nothing behind when the photo is damaged on its way', async () => {
	await connect();
	const albumId = await newAlbum();

	await expect(send(albumId, 'the phot0', 'the photo')).rejects.toMatchObject({
		code: 'photo-damaged'
	});
	expect(creasy.files.stored.size).toBe(0);
});

test('takes a file away again when Creasy File does not list it', async () => {
	await connect();
	const albumId = await newAlbum();
	creasy.files.unlisted = true;

	await expect(send(albumId, 'the photo')).rejects.toMatchObject({ code: 'storage-failed' });
	expect(creasy.files.stored.size).toBe(0);
});

test('says so when the account is full', async () => {
	await connect();
	const albumId = await newAlbum();
	creasy.files.limit = 5;

	await expect(send(albumId, 'the photo')).rejects.toMatchObject({ code: 'storage-full' });
	expect((await run(() => ownCreasyFile(db, 'u1')))!.total).toBe(5);
});

test('counts our photos and the whole account', async () => {
	await connect();
	const albumId = await newAlbum();
	await send(albumId, 'the photo');
	creasy.files.stored.set(`${people.ploy.sub}/other`, {
		type: 'text/plain',
		bytes: new TextEncoder().encode('12345')
	});

	const space = { photos: 9, used: 14, total: 5 * 1024 ** 3 };
	expect(await run(() => ownCreasyFile(db, 'u1'))).toMatchObject(space);
	expect(await run(() => albumStorage(db, albumId))).toMatchObject(space);
});

test('renews an old token once, however many ask at the same time', async () => {
	await connect();
	await wearOut();

	const all = await run(async () => {
		const opened = await storage();
		return Promise.all(Array.from({ length: 8 }, () => openStorage(opened).usage()));
	});

	expect(all.every((usage) => usage?.used === 0)).toBe(true);
	expect(creasy.files.renewals).toBe(1);
	expect((await connection()).refreshLockUntil).toBeNull();
	// The new token can be renewed too.
	await wearOut();
	await run(async () => openStorage(await storage()).usage());
	expect(creasy.files.renewals).toBe(2);
});

test('an upload takes a token that lasts until its end', async () => {
	creasy.files.tokenLife = 300;
	await connect();
	const albumId = await newAlbum();
	creasy.files.tokenLife = 900;
	await run(async () => openStorage(await storage()).usage());
	expect(creasy.files.renewals).toBe(0);

	await send(albumId, 'the photo');
	expect(creasy.files.renewals).toBe(1);
});

test('asks to connect again when Creasy cut the connection, and then goes on', async () => {
	await connect();
	const albumId = await newAlbum();
	const { id, credentials } = await connection();
	await wearOut();
	const old = await connection();
	await run(async () => openStorage(await storage()).usage());
	// The same token a second time.
	await db
		.update(storageConnection)
		.set({ credentials: old.credentials })
		.where(eq(storageConnection.id, id));

	await expect(send(albumId, 'the photo')).rejects.toMatchObject({ code: 'storage-disconnected' });
	expect(await connection()).toMatchObject({ status: 'reconnect', credentials: null });
	expect(await run(() => ownCreasyFile(db, 'u1'))).toMatchObject({ status: 'reconnect' });

	expect(await connect()).toBeUndefined();
	expect((await connection()).credentials).not.toBe(credentials);
	expect((await connection()).id).toBe(id);
	expect(await send(albumId, 'the photo')).toMatchObject({ duplicate: false });
});

test('asks to connect again when the secret of the site has changed', async () => {
	await connect();
	const changed = {
		...env,
		BETTER_AUTH_SECRET: 'another-secret-that-is-long-enough-too'
	} as unknown as App.Platform['env'];

	expect(await withEnv(changed, () => ownCreasyFile(db, 'u1'))).toMatchObject({
		status: 'reconnect'
	});
	expect(await connect()).toBeUndefined();
});
