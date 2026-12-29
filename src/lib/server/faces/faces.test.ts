import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { openLocalD1 } from '../../../../scripts/local-d1';
import { vectorLength, type Face } from '../../faces/find';
import { app } from '../api';
import type { AuthUser } from '../auth';
import { createDb } from '../db';
import * as schema from '../db/schema';
import { withEnv } from '../env';
import { alike, findPerson } from './match';
import { lock, packFaces, unlock, unpackFaces } from './pack';
import { mostSearches } from './search';

const key = randomBytes(32).toString('base64url');

/** A face that points in one direction, and `aside` of the way into another. */
function face(direction: number, aside = 0, other = 100): Face {
	const vector = new Int8Array(vectorLength);
	vector[direction] = Math.round(127 * Math.sqrt(1 - aside ** 2));
	vector[other] = Math.round(127 * aside);
	return { x: 0.25, y: 0.5, width: 0.125, height: 0.2, vector };
}
const toText = ({ vector }: Face) => btoa(String.fromCharCode(...new Uint8Array(vector.buffer)));

test('faces come out of a file as they went in', () => {
	const faces = new Map([
		['one', [face(1), face(2)]],
		['nobody', []],
		['two', [face(3)]]
	]);
	const read = unpackFaces(packFaces(faces));
	expect([...read.keys()]).toEqual(['one', 'nobody', 'two']);
	expect(read.get('nobody')).toEqual([]);
	expect(read.get('two')?.[0].vector).toEqual(face(3).vector);
	expect(read.get('one')?.[1].x).toBeCloseTo(0.25, 4);
	expect(read.get('one')?.[1].height).toBeCloseTo(0.2, 4);
});

test('a file can only be read with its key and for its album', async () => {
	const bytes = packFaces(new Map([['one', [face(1)]]]));
	const locked = await lock(key, 'album', bytes);
	expect(new TextDecoder('latin1').decode(locked).includes('one')).toBe(false);
	expect(await unlock(key, 'album', locked)).toEqual(bytes);
	await expect(unlock(key, 'other', locked)).rejects.toThrow();
	await expect(unlock(randomBytes(32).toString('base64url'), 'album', locked)).rejects.toThrow();
});

test('a search finds the same person, also through their other photos', () => {
	// `far` is not like the selfie, only like what the selfie and `near` have in common.
	const near = face(1, Math.sqrt(1 - (alike.sure + 0.1) ** 2));
	const far = face(1, Math.sqrt(1 - (alike.same - 0.1) ** 2));
	const album = new Map<string, Face[]>([
		['near', [face(50), near]],
		['far', [far]],
		['stranger', [face(60)]],
		['empty', []]
	]);
	expect(findPerson(face(1).vector, [album, new Map<string, Face[]>()])).toEqual([
		['near', 'far'],
		[]
	]);
	album.delete('near');
	expect(findPerson(face(1).vector, [album])).toEqual([[]]);
});

let d1: Awaited<ReturnType<typeof openLocalD1>>;
let db: ReturnType<typeof createDb>;
/** Stands in for R2, with its conditions. */
const files = new Map<string, { bytes: Uint8Array<ArrayBuffer>; etag: string }>();
let writes = 0;
let beforeWrite: (() => unknown) | undefined;
let deleteFails = false;
type Condition = { onlyIf: { etagMatches?: string; etagDoesNotMatch?: string } };
const bucket = {
	get(name: string) {
		const file = files.get(name);
		return Promise.resolve(
			file && { etag: file.etag, arrayBuffer: () => Promise.resolve(file.bytes.slice().buffer) }
		);
	},
	async put(name: string, bytes: Uint8Array<ArrayBuffer>, { onlyIf }: Condition) {
		const first = beforeWrite;
		beforeWrite = undefined;
		await first?.();
		const etag = files.get(name)?.etag;
		if (onlyIf.etagMatches ? onlyIf.etagMatches !== etag : etag) return null;
		files.set(name, { bytes, etag: `v${writes++}` });
		return {};
	},
	list: () =>
		Promise.resolve({ objects: [...files.keys()].map((key) => ({ key })), truncated: false }),
	delete(names: string | string[]) {
		if (deleteFails) return Promise.reject(new Error('Not now'));
		for (const name of [names].flat()) files.delete(name);
		return Promise.resolve();
	}
};

type Role = (typeof schema.roles)[number];
async function ask(
	method: string,
	path: string,
	{ as = 'user', json, secret = key }: { as?: Role | null; json?: unknown; secret?: string } = {}
) {
	const env = { DB: d1.DB, FACES: bucket, FACE_KEY: secret } as unknown as App.Platform['env'];
	const work: Promise<unknown>[] = [];
	const request = new Request(`http://localhost/api/${path}`, {
		method,
		...(json !== undefined && {
			body: JSON.stringify(json),
			headers: { 'content-type': 'application/json' }
		})
	});
	const user = as && ({ id: as, role: as, suspendedAt: null } as AuthUser);
	const response = await withEnv(
		env,
		() => app.handle(request),
		user,
		(more) => void work.push(more)
	);
	const body = await response.json<Record<string, unknown>>();
	await Promise.all(work);
	return { status: response.status, body };
}

const boxed = ({ x, y, width, height, vector }: Face) => ({
	...{ x, y, width, height },
	vector: toText({ vector } as Face)
});
const save = (album: string, photos: Record<string, Face[]>) =>
	ask('POST', `internal/albums/${album}/faces`, {
		as: 'staff',
		json: { photos: Object.entries(photos).map(([id, faces]) => ({ id, faces: faces.map(boxed) })) }
	});
const search = (json: unknown, more: Parameters<typeof ask>[2] = {}) =>
	ask('POST', 'internal/face-search', { json, ...more });
const foundIn = (body: Record<string, unknown>) =>
	(body.albums as { slug: string; photos: { id: string }[] }[]).map(({ slug, photos }) => [
		slug,
		...photos.map(({ id }) => id)
	]);

async function addAlbum(id: string, more: Partial<typeof schema.album.$inferInsert> = {}) {
	await db.insert(schema.album).values({
		...{ id, slug: id, name: id, storageConnectionId: 'storage', createdBy: 'admin' },
		...{ visibility: 'publish', faceSearch: true },
		...more
	});
	for (const [index, name] of ['1', '2', '3'].entries()) {
		const photoId = `${id}-${name}`;
		const takenAt = new Date(1000 - index);
		await db.insert(schema.file).values({
			...{ id: `f-${photoId}`, key: photoId, url: `/files/${photoId}`, kind: 'photo_preview' },
			...{ mimeType: 'image/jpeg', size: 1, uploadedBy: 'admin' }
		});
		await db.insert(schema.photo).values({
			...{ id: photoId, storageConnectionId: 'storage', uploadedBy: 'admin', status: 'ready' },
			...{ fileName: name, mimeType: 'image/jpeg', size: 1, checksum: photoId, takenAt },
			previewFileId: `f-${photoId}`
		});
		await db
			.insert(schema.albumPhoto)
			.values({ albumId: id, photoId, checksum: photoId, takenAt, addedBy: 'admin' });
	}
}

beforeAll(async () => {
	vi.spyOn(console, 'error').mockImplementation(() => undefined);
	d1 = await openLocalD1();
	db = createDb(d1.DB);
	await db
		.insert(schema.user)
		.values(
			schema.roles.map((role) => ({ id: role, name: role, email: `${role}@example.com`, role }))
		);
	await db.insert(schema.storageConnection).values({
		...{ id: 'storage', userId: 'admin', provider: 'local', accountId: 'a', status: 'active' }
	});
}, 30_000);

beforeEach(async () => {
	files.clear();
	await db.delete(schema.faceSearchCount);
	await db.delete(schema.albumPhoto);
	await db.delete(schema.photo);
	await db.delete(schema.album);
	await db.delete(schema.file);
});

afterAll(async () => {
	vi.restoreAllMocks();
	await d1.close();
});

test('staff save faces, and people find photos by them', async () => {
	await addAlbum('party');
	const list = () => ask('GET', 'internal/albums/party/faces', { as: 'staff' });
	expect((await list()).body).toMatchObject({ total: 3, done: 0 });
	expect((await save('party', { 'party-1': [face(1)], 'party-2': [] })).status).toBe(200);
	expect((await list()).body).toEqual({
		...{ total: 3, done: 2 },
		waiting: [{ id: 'party-3', url: '/files/party-3' }]
	});
	await save('party', { 'party-3': [face(2), face(1, 0.2)], 'not-in-it': [face(1)] });

	const { status, body } = await search({ vector: toText(face(1)) });
	expect(status).toBe(200);
	expect(foundIn(body)).toEqual([['party', 'party-1', 'party-3']]);
	expect(JSON.stringify(body)).not.toContain('vector');
	const other = await search({ album: 'party', photo: 'party-3', face: 0 });
	expect(foundIn(other.body)).toEqual([['party', 'party-3']]);
	expect((await search({ album: 'party', photo: 'party-3', face: 2 })).status).toBe(404);
	expect((await search({})).status).toBe(422);
});

test('people see where faces are, but never their numbers', async () => {
	await addAlbum('party');
	await save('party', { 'party-1': [face(1)] });
	const { body } = await ask('GET', 'internal/albums/party/photos/party-1/faces');
	expect(Object.keys((body.faces as object[])[0])).toEqual(['x', 'y', 'width', 'height']);
	expect((await ask('GET', 'internal/albums/party/photos/other/faces')).status).toBe(404);
});

test('each action is only for the people who may do it', async () => {
	await addAlbum('party');
	const vector = toText(face(1));
	expect((await search({ vector }, { as: null })).status).toBe(401);
	expect(
		(await ask('GET', 'internal/albums/party/photos/party-1/faces', { as: null })).status
	).toBe(401);
	expect((await ask('GET', 'internal/albums/party/faces')).status).toBe(403);
	const json = { photos: [{ id: 'party-1', faces: [] }] };
	expect((await ask('POST', 'internal/albums/party/faces', { json })).status).toBe(403);
	expect((await ask('GET', 'internal/face-search', { as: null })).body.total).toBe(1);
});

test('only albums that are open for it are searched', async () => {
	await addAlbum('open');
	await addAlbum('unlisted', { visibility: 'unlist' });
	await addAlbum('hidden', { visibility: 'hide' });
	await addAlbum('off', { faceSearch: false });
	for (const id of ['open', 'unlisted', 'hidden']) await save(id, { [`${id}-1`]: [face(1)] });
	expect((await save('off', { 'off-1': [face(1)] })).body).toMatchObject({
		code: 'face-search-off'
	});

	const vector = toText(face(1));
	expect(foundIn((await search({ vector })).body)).toEqual([['open', 'open-1']]);
	expect(foundIn((await search({ vector, album: 'unlisted' })).body)).toEqual([
		['unlisted', 'unlisted-1']
	]);
	for (const album of ['hidden', 'off', 'missing'])
		expect((await search({ vector, album }, { as: 'super_admin' })).status).toBe(404);
	expect((await ask('GET', 'internal/face-search')).body.total).toBe(1);
});

test('turning it off, or deleting photos or the album, deletes their faces', async () => {
	await addAlbum('party');
	await save('party', { 'party-1': [face(1)], 'party-2': [face(1)] });
	const read = async () =>
		unpackFaces(await unlock(key, 'party', files.get('faces/party')?.bytes ?? new Uint8Array()));
	await ask('DELETE', 'v1/albums/party/photos', { as: 'admin', json: { photos: ['party-1'] } });
	expect([...(await read()).keys()]).toEqual(['party-2']);
	await save('party', { 'party-3': [] });
	expect((await read()).size).toBe(2);

	await ask('PATCH', 'v1/albums/party', { as: 'admin', json: { faceSearch: false } });
	expect(files.size).toBe(0);
	await ask('PATCH', 'v1/albums/party', { as: 'admin', json: { faceSearch: true } });
	await save('party', { 'party-2': [face(1)] });
	expect(files.size).toBe(1);
	await ask('DELETE', 'internal/albums/party', { as: 'admin', json: { name: 'party' } });
	expect(files.size).toBe(0);
});

test('faces that could not be deleted go the next time', async () => {
	await addAlbum('party');
	await addAlbum('other');
	for (const id of ['party', 'other']) await save(id, { [`${id}-1`]: [face(1)] });
	deleteFails = true;
	const answer = await ask('DELETE', 'internal/albums/party', {
		as: 'admin',
		json: { name: 'party' }
	});
	deleteFails = false;
	expect(answer.status).toBe(200);
	expect(files.size).toBe(2);
	await ask('DELETE', 'v1/albums/other/photos', { as: 'admin', json: { photos: ['other-2'] } });
	expect([...files.keys()]).toEqual(['faces/other']);
});

test('two people can save at the same time', async () => {
	await addAlbum('party');
	await save('party', { 'party-1': [face(1)] });
	beforeWrite = () => save('party', { 'party-2': [face(1)] });
	await save('party', { 'party-3': [face(1)] });
	expect(foundIn((await search({ vector: toText(face(1)) })).body)[0]).toHaveLength(4);
});

test('faces that arrive while the search is turned off are not kept', async () => {
	await addAlbum('party');
	beforeWrite = () => ask('PATCH', 'v1/albums/party', { as: 'admin', json: { faceSearch: false } });
	expect((await save('party', { 'party-1': [face(1)] })).status).toBe(409);
	expect(files.size).toBe(0);
});

test('a person can only search so often in an hour', async () => {
	const vector = toText(face(1));
	await db
		.insert(schema.faceSearchCount)
		.values({ userId: 'user', since: new Date(), count: mostSearches - 1 });
	expect((await search({ vector })).status).toBe(200);
	expect((await search({ vector })).body).toMatchObject({ code: 'too-many-searches' });
	expect((await search({ vector }, { as: 'staff' })).status).toBe(200);
	await db.update(schema.faceSearchCount).set({ since: new Date(Date.now() - 61 * 60 * 1000) });
	expect((await search({ vector })).status).toBe(200);
});

test('without a key there is no face search', async () => {
	await addAlbum('party');
	const vector = toText(face(1));
	expect((await ask('GET', 'internal/face-search', { secret: '' })).body.total).toBe(0);
	expect((await search({ vector, album: 'party' }, { secret: '' })).status).toBe(404);
	expect((await ask('GET', 'v1/albums/party', { secret: '' })).body.faceSearch).toBe(false);
});

test('faces that were locked with another key are read again', async () => {
	await addAlbum('party');
	await save('party', { 'party-1': [face(1)] });
	const secret = randomBytes(32).toString('base64url');
	const { body } = await ask('GET', 'internal/albums/party/faces', { as: 'staff', secret });
	expect(body.done).toBe(0);
});
