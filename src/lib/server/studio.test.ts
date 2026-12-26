import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { openLocalD1 } from '../../../scripts/local-d1';
import { app } from './api';
import type { AuthUser } from './auth';
import { createDb } from './db';
import * as schema from './db/schema';
import { withEnv } from './env';

type Role = (typeof schema.roles)[number];

let d1: Awaited<ReturnType<typeof openLocalD1>>;
let db: ReturnType<typeof createDb>;
/** Stands in for R2. */
const files = new Map<string, Uint8Array<ArrayBuffer>>();
let brokenStorage = false;
const bucket = {
	async put(key: string, body: ReadableStream<Uint8Array>) {
		const bytes = new Uint8Array(await new Response(body).arrayBuffer());
		if (brokenStorage) throw new Error('The storage is down');
		files.set(key, bytes);
		return { size: bytes.length };
	},
	delete(keys: string | string[]) {
		if (brokenStorage) return Promise.reject(new Error('The storage is down'));
		for (const key of [keys].flat()) files.delete(key);
		return Promise.resolve();
	},
	list: ({ prefix }: { prefix: string }) =>
		Promise.resolve({
			truncated: false,
			objects: [...files]
				.filter(([key]) => key.startsWith(prefix))
				.map(([key, { length }]) => ({ key, size: length }))
		})
};

/** Sends a request as someone with this role, and waits for the work that goes on after it. */
async function ask(
	method: string,
	path: string,
	{ as = 'admin', json, ...init }: RequestInit & { as?: Role | null; json?: unknown } = {},
	url = 'http://localhost:5179'
) {
	const env = { DB: d1.DB, FILES: bucket, BETTER_AUTH_URL: url } as unknown as App.Platform['env'];
	const work: Promise<unknown>[] = [];
	const request = new Request(`${url}/api/${path}`, {
		method,
		...init,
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
	const answer = {
		status: response.status,
		body: await response.json<Record<string, unknown>>()
	};
	await Promise.all(work);
	return answer;
}

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

const upload = (album: string, content: string, more: Record<string, string> = {}) => {
	const { type = 'image/jpeg', size = String(content.length), ...query } = more;
	const search = new URLSearchParams({ name: 'a.jpg', checksum: sha256(content), ...query });
	return ask('POST', `v1/albums/${album}/photos?${search}`, {
		as: 'staff',
		body: content,
		headers: { 'content-type': type, 'content-length': size }
	});
};

/** An album with photos that are ready, each with a small copy. */
async function albumWith(name: string, ...contents: string[]) {
	const { body } = await ask('POST', 'v1/albums', { json: { name } });
	const ids: string[] = [];
	for (const content of contents) {
		const { id } = (await upload(body.id as string, content)).body as { id: string };
		const copy = `thumb-${id}`;
		files.set(copy, new Uint8Array(1));
		await db.insert(schema.file).values({
			id: copy,
			key: copy,
			url: `https://cdn.example.com/${copy}`,
			kind: 'photo_thumb',
			mimeType: 'image/webp',
			size: 1,
			uploadedBy: 'staff'
		});
		await db
			.update(schema.photo)
			.set({ status: 'ready', thumbFileId: copy })
			.where(eq(schema.photo.id, id));
		ids.push(id);
	}
	return { id: body.id as string, slug: body.slug as string, photos: ids };
}

const albumRow = async (id: string) =>
	(await db.select().from(schema.album).where(eq(schema.album.id, id)))[0];

beforeAll(async () => {
	vi.spyOn(console, 'error').mockImplementation(() => undefined);
	// Workers have this one, and Node does not.
	vi.stubGlobal('FixedLengthStream', function () {
		return new TransformStream();
	});
	d1 = await openLocalD1();
	db = createDb(d1.DB);
	await db
		.insert(schema.user)
		.values(
			schema.roles.map((role) => ({ id: role, name: role, email: `${role}@example.com`, role }))
		);
	await db.insert(schema.category).values({ id: 'c1', slug: 'sport', name: 'กีฬา' });
});

beforeEach(async () => {
	brokenStorage = false;
	files.clear();
	await db.delete(schema.photo);
	await db.delete(schema.albumPhoto);
	await db.delete(schema.album);
	await db.delete(schema.tag);
});

afterAll(async () => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	await d1.close();
});

test('each action is only for the roles that may do it', async () => {
	const { id, photos } = await albumWith('Roles', 'one');
	const name = 'Roles';
	const admins = [
		['POST', 'v1/albums', { name }],
		['PATCH', `v1/albums/${id}`, { name }],
		['GET', 'internal/album-slug?name=a'],
		['GET', 'internal/tags'],
		['DELETE', `internal/albums/${id}`, { name: 'Wrong' }]
	] as const;
	const staff = [
		['POST', `v1/albums/${id}/sections`, { name }],
		['PUT', `v1/albums/${id}/sections`, { sections: [] }],
		['PATCH', `v1/albums/${id}/sections/a`, { name }],
		['DELETE', `v1/albums/${id}/sections/a`],
		['PATCH', `v1/albums/${id}/sections/a/photos`, {}],
		['POST', `v1/albums/${id}/photos?name=a&checksum=${sha256('a')}`],
		['DELETE', `v1/albums/${id}/photos`, { photos }],
		['GET', `internal/albums/${id}/storage`]
	] as const;
	for (const [method, path, json] of [...admins, ...staff]) {
		expect((await ask(method, path, { as: null, json })).status, path).toBe(401);
		expect((await ask(method, path, { as: 'user', json })).body, path).toMatchObject({
			code: 'not-allowed'
		});
	}
	for (const [method, path, json] of admins)
		expect((await ask(method, path, { as: 'staff', json })).status, path).toBe(403);
	for (const [method, path, json] of staff)
		expect((await ask(method, path, { as: 'staff', json })).status, path).not.toBe(403);
});

test('a new album is hidden, and gets a slug and a storage by itself', async () => {
	const { status, body } = await ask('POST', 'v1/albums', {
		json: { name: ' Freshy Night 2026 ', description: '  ', category: 'sport', date: '2026-08-20' }
	});

	expect(status).toBe(201);
	expect(body.slug).toBe('freshy-night-2026');
	expect(await albumRow(body.id as string)).toMatchObject({
		name: 'Freshy Night 2026',
		description: null,
		categoryId: 'c1',
		eventDate: '2026-08-20',
		visibility: 'hide',
		publishedAt: null,
		storageConnectionId: 'local-admin'
	});
	const second = await ask('POST', 'v1/albums', { json: { name: 'Freshy Night 2026' } });
	expect(second.body.slug).toBe('freshy-night-2026-2');
	const thai = await ask('POST', 'v1/albums', { json: { name: 'กีฬาสี' } });
	expect(thai.body.slug).toMatch(/^album-[0-9a-f]{8}$/);
});

test('refuses values that are wrong', async () => {
	const { id, slug } = await albumWith('First');
	const code = async (json: object) => (await ask('POST', 'v1/albums', { json })).body.code;

	expect(await code({ name: 'A', slug })).toBe('slug-taken');
	// Printed QR codes have the ID, so it must keep leading to its own album.
	expect(await code({ name: 'A', slug: id })).toBe('slug-taken');
	expect(await code({ name: 'A', category: 'nothing' })).toBe('no-such-category');
	for (const json of [
		{ name: '  ' },
		{ name: 'A', slug: 'Not good' },
		{ name: 'A', slug: '-a' },
		{ name: 'A', date: '2026-13-40' },
		{ name: 'A', visibility: 'everyone' }
	])
		expect((await ask('POST', 'v1/albums', { json })).status, JSON.stringify(json)).toBe(422);
	expect(await db.$count(schema.album)).toBe(1);
});

test('outside this computer, an album needs a storage that was connected', async () => {
	const { status, body } = await ask(
		'POST',
		'v1/albums',
		{ as: 'super_admin', json: { name: 'A' } },
		'https://photo.example.com'
	);
	expect([status, body.code]).toEqual([409, 'storage-needed']);
});

test('changes only what was sent', async () => {
	const { id } = await albumWith('Before');
	const change = (json: object) => ask('PATCH', `v1/albums/${id}`, { json });

	await change({ nameEn: 'English', description: 'Text', category: 'sport' });
	await change({ description: null });
	expect(await albumRow(id)).toMatchObject({
		name: 'Before',
		nameEn: 'English',
		description: null,
		categoryId: 'c1'
	});

	expect((await change({ slug: 'after' })).body).toEqual({ id, slug: 'after' });
	expect((await change({ slug: 'after' })).status).toBe(200);
	const other = await albumWith('Other');
	expect((await change({ name: 'Lost', slug: other.slug })).body.code).toBe('slug-taken');
	expect((await albumRow(id)).name).toBe('Before');
	expect((await ask('PATCH', 'v1/albums/nothing', { json: { name: 'A' } })).status).toBe(404);
});

test('keeps the day an album was first published', async () => {
	const { id } = await albumWith('Year');
	const show = async (visibility: string) => {
		await ask('PATCH', `v1/albums/${id}`, { json: { visibility } });
		return (await albumRow(id)).publishedAt;
	};
	expect(await show('unlist')).toBeNull();
	const first = await show('publish');
	expect(first).toBeInstanceOf(Date);
	expect(await show('hide')).toEqual(first);
	expect(await show('publish')).toEqual(first);
});

test('finds tags by name, and makes the ones that are new', async () => {
	const { id } = await albumWith('Tags');
	const put = async (tags: string[]) => {
		await ask('PATCH', `v1/albums/${id}`, { json: { tags } });
		const { body } = await ask('GET', `v1/albums/${id}`);
		return (body.tags as { name: string }[]).map(({ name }) => name).sort();
	};
	expect(await put(['Night', ' night ', 'กลางคืน', 'C', 'C++', ' '])).toEqual([
		'C',
		'C++',
		'Night',
		'กลางคืน'
	]);
	expect(await put(['NIGHT'])).toEqual(['Night']);
	expect(await put(['CAFÉ'])).toEqual(['CAFÉ']);
	expect(await put(['CAFÉ'])).toEqual(['CAFÉ']);
	expect(await put([])).toEqual([]);
	expect(await db.$count(schema.tag)).toBe(5);
	expect((await ask('GET', 'internal/tags')).body.tags).toHaveLength(5);
});

test('tells whether a slug is free', async () => {
	const { id, slug } = await albumWith('Mine');
	const free = async (query: string) => (await ask('GET', `internal/album-slug?${query}`)).body;

	expect(await free(`slug=${slug}`)).toEqual({ slug, free: false });
	expect(await free(`slug=${slug}&album=${id}`)).toEqual({ slug, free: true });
	expect(await free('name=Mine')).toEqual({ slug: 'mine-2', free: true });
	expect((await ask('GET', 'internal/album-slug?slug=Bad+one')).status).toBe(422);
});

test('sections can be added, renamed, put in order, filled and deleted', async () => {
	const { id, photos } = await albumWith('Sections', 'one', 'two');
	const elsewhere = await albumWith('Elsewhere', 'three');
	const at = `v1/albums/${id}/sections`;
	const add = async (name: string) => (await ask('POST', at, { json: { name } })).body.slug;

	expect(await add('Opening')).toBe('opening');
	expect(await add('Opening')).toBe('opening-2');
	const thai = await add('หลังเวที');
	expect(thai).toMatch(/^section-/);

	await ask('PATCH', `${at}/opening-2`, { json: { name: 'Closing' } });
	const order = ['opening-2', thai, 'opening'];
	expect((await ask('PUT', at, { json: { sections: order } })).status).toBe(200);
	for (const sections of [['opening'], [...order, 'opening'], ['a', 'b', 'c']])
		expect((await ask('PUT', at, { json: { sections } })).body.code).toBe('sections-changed');

	const put = (json: object, slug = 'opening') =>
		ask('PATCH', `${at}/${slug}/photos`, { json }).then(({ body }) => body);
	expect(await put({ add: [...photos, ...elsewhere.photos, 'nothing'] })).toEqual({ photos: 2 });
	expect(await put({ add: photos }, 'opening-2')).toEqual({ photos: 2 });
	expect(await put({ add: photos, remove: [photos[0]] })).toEqual({ photos: 2 });
	expect(await put({ remove: [photos[0]] })).toEqual({ photos: 1 });

	const shown = async () =>
		((await ask('GET', `v1/albums/${id}`)).body.sections as { name: string; photos: number }[]).map(
			({ name, photos }) => [name, photos]
		);
	expect(await shown()).toEqual([
		['Closing', 2],
		['Opening', 1]
	]);
	expect((await ask('DELETE', `${at}/opening-2`)).status).toBe(200);
	expect((await ask('DELETE', `${at}/opening-2`)).status).toBe(404);
	expect(await shown()).toEqual([['Opening', 1]]);
	expect((await ask('GET', `v1/albums/${id}`)).body.photos).toBe(2);
});

test('stores an original, and keeps it out of sight until it has its small copies', async () => {
	const { id } = await albumWith('Upload');
	await ask('POST', `v1/albums/${id}/sections`, { json: { name: 'Stage' } });
	const { status, body } = await upload(id, 'picture', { section: 'stage', name: 'ภาพ.jpg' });

	expect([status, body.duplicate]).toEqual([201, false]);
	const key = `originals/admin/${id}/${body.id as string}`;
	expect(new TextDecoder().decode(files.get(key))).toBe('picture');
	const [photo] = await db.select().from(schema.photo);
	expect(photo).toMatchObject({
		storageRef: key,
		status: 'uploading',
		uploadedBy: 'staff',
		fileName: 'ภาพ.jpg',
		size: 7
	});
	expect(await db.$count(schema.photoSection)).toBe(1);
	expect((await ask('GET', `v1/albums/${id}`)).body.photos).toBe(0);
	expect((await ask('GET', `internal/albums/${id}/storage`)).body).toEqual({
		photos: 7,
		used: 7,
		total: 5 * 1024 ** 3,
		uploadsAtOnce: 3
	});
});

test('skips a photo that the album has, but not one that another album has', async () => {
	const { id } = await albumWith('One');
	const other = await albumWith('Two');
	const first = await upload(id, 'same');

	expect(await upload(id, 'same')).toEqual({
		status: 200,
		body: { id: first.body.id, duplicate: true }
	});
	expect(files.size).toBe(1);
	expect((await upload(other.id, 'same')).status).toBe(201);
	expect(await db.$count(schema.photo)).toBe(2);
});

test('two uploads of one photo at the same time leave one', async () => {
	const { id } = await albumWith('Race');
	const answers = await Promise.all([upload(id, 'same'), upload(id, 'same')]);

	expect(answers.map(({ status }) => status).sort()).toEqual([200, 201]);
	expect(await db.$count(schema.photo)).toBe(1);
	expect(files.size).toBe(1);
});

test('refuses files that it cannot take', async () => {
	const { id } = await albumWith('Refuse');
	const code = async (more: Record<string, string>) =>
		(await upload(id, 'picture', more)).body.code;

	expect(await code({ type: 'image/gif' })).toBe('photo-type-not-supported');
	expect(await code({ type: 'toString' })).toBe('photo-type-not-supported');
	expect(await code({ size: '0' })).toBe('content-length-needed');
	expect(await code({ size: String(50 * 1024 ** 2 + 1) })).toBe('photo-too-large');
	expect(await code({ size: String(20 * 1024 ** 2 + 1), type: 'image/heic' })).toBe(
		'photo-too-large'
	);
	expect(await code({ section: 'nothing' })).toBe('no-such-section');
	expect(await code({ checksum: sha256('other') })).toBe('photo-damaged');
	expect(await code({ size: '3' })).toBe('photo-damaged');
	expect(await code({ size: '99' })).toBe('photo-damaged');
	expect((await upload('nothing', 'picture')).status).toBe(404);
	expect(await db.$count(schema.photo)).toBe(0);
	expect(files.size).toBe(0);
});

test('an upload that failed or was given up can be sent again', async () => {
	const { id } = await albumWith('Again');
	brokenStorage = true;
	expect((await upload(id, 'picture')).body.code).toBe('storage-failed');
	brokenStorage = false;
	const second = await upload(id, 'picture');
	expect(second.status).toBe(201);

	await db.update(schema.photo).set({ createdAt: new Date(Date.now() - 16 * 60 * 1000) });
	const third = await upload(id, 'picture');
	expect(third.status).toBe(201);
	expect(third.body.id).not.toBe(second.body.id);
	expect([await db.$count(schema.photo), files.size]).toEqual([1, 1]);
});

test('does not send photos to a storage that was disconnected', async () => {
	const { id } = await albumWith('Gone');
	const set = (status: 'active' | 'reconnect') =>
		db.update(schema.storageConnection).set({ status });
	await set('reconnect');
	expect((await upload(id, 'picture')).body.code).toBe('storage-disconnected');
	await set('active');
});

test('deletes a photo for good only when no other album has it', async () => {
	const { id, photos } = await albumWith('Photos', 'one', 'two');
	const other = await albumWith('Shared');
	const share = { albumId: other.id, photoId: photos[0], addedBy: 'staff' };
	await db.insert(schema.albumPhoto).values({ ...share, checksum: 'x', takenAt: new Date() });

	const { body } = await ask('DELETE', `v1/albums/${id}/photos`, {
		as: 'staff',
		json: { photos: [...photos, 'nothing'] }
	});

	expect(body).toEqual({ removed: 2, deleted: 1 });
	expect((await db.select().from(schema.photo)).map(({ id }) => id)).toEqual([photos[0]]);
	expect([...files.keys()].sort()).toEqual([
		`originals/admin/${id}/${photos[0]}`,
		`thumb-${photos[0]}`
	]);
	expect((await ask('GET', `v1/albums/${other.id}`)).body.photos).toBe(1);
});

test('uses a photo of the album as its cover, and another one when that leaves', async () => {
	const { id, photos } = await albumWith('Cover', 'one', 'two');
	const stranger = await albumWith('Stranger', 'three');
	const cover = (photo: string) => ask('PATCH', `v1/albums/${id}`, { json: { cover: photo } });

	expect((await cover(photos[0])).status).toBe(200);
	expect((await albumRow(id)).thumbnailFileId).toBe(`thumb-${photos[0]}`);
	expect((await cover(stranger.photos[0])).body.code).toBe('no-such-photo');
	expect((await cover('random')).status).toBe(200);

	await cover(photos[0]);
	const remove = (photo: string) =>
		ask('DELETE', `v1/albums/${id}/photos`, { json: { photos: [photo] } });
	await remove(photos[0]);
	expect((await albumRow(id)).thumbnailFileId).toBe(`thumb-${photos[1]}`);
	await remove(photos[1]);
	expect((await albumRow(id)).thumbnailFileId).toBeNull();
});

test('deletes an album with its photos after its name was typed', async () => {
	const { id, photos } = await albumWith('Old one', 'one', 'two');
	const other = await albumWith('Other', 'three');
	const remove = (name: string) => ask('DELETE', `internal/albums/${id}`, { json: { name } });

	expect((await remove('old one')).body.code).toBe('name-does-not-match');
	expect((await remove('Old one')).body).toEqual({ deleted: 2 });
	expect((await remove('Old one')).status).toBe(404);
	expect((await db.select().from(schema.photo)).map(({ id }) => id)).toEqual(other.photos);
	expect([...files.keys()].filter((key) => photos.some((photo) => key.includes(photo)))).toEqual(
		[]
	);
	expect(await db.$count(schema.file)).toBeGreaterThan(0);
});

test('tries again later when the storage does not delete a file', async () => {
	const { id } = await albumWith('Down', 'one');
	brokenStorage = true;
	await ask('DELETE', `internal/albums/${id}`, { json: { name: 'Down' } });
	expect(await db.$count(schema.photo, eq(schema.photo.status, 'deleting'))).toBe(1);

	brokenStorage = false;
	const next = await albumWith('Next');
	await upload(next.id, 'two');
	expect(await db.$count(schema.photo, eq(schema.photo.status, 'deleting'))).toBe(0);
	expect(files.size).toBe(1);
});
