import { afterAll, beforeAll, expect, test } from 'vitest';
import { openLocalD1 } from '../../../scripts/local-d1';
import { canSeeHidden } from './access';
import {
	getAlbum,
	getCopies,
	getOriginal,
	getOriginals,
	getPhoto,
	listPhotos,
	setFavorite
} from './album';
import { createDb } from './db';
import * as schema from './db/schema';
import { attachment } from './download';

let d1: Awaited<ReturnType<typeof openLocalD1>>;
let db: ReturnType<typeof createDb>;

const at = (minute: number) => new Date(Date.UTC(2026, 11, 5, 9, minute));

beforeAll(async () => {
	d1 = await openLocalD1();
	db = createDb(d1.DB);
	await db.insert(schema.user).values([
		{ id: 'owner', name: 'Owner', email: 'owner@example.com', username: 'owner' },
		{ id: 'shy', name: 'Shy', email: 'shy@example.com', showCredit: false }
	]);
	await db
		.insert(schema.storageConnection)
		.values({ id: 'storage', userId: 'owner', provider: 'sample', accountId: 'test' });
	const album = (id: string, visibility: 'hide' | 'unlist' | 'publish', slug = `${id}-slug`) => ({
		id,
		slug,
		visibility,
		name: id,
		storageConnectionId: 'storage',
		createdBy: 'owner'
	});
	await db
		.insert(schema.album)
		.values([
			album('open', 'publish'),
			album('link', 'unlist'),
			album('secret', 'hide'),
			album('other', 'publish', 'open')
		]);
	await db.insert(schema.file).values(
		['a', 'c', 'broken'].map((id) => ({
			id: `thumb-${id}`,
			key: id,
			url: `/thumb/${id}`,
			kind: 'photo_thumb' as const,
			mimeType: 'image/webp',
			size: 1,
			uploadedBy: 'owner'
		}))
	);
	const photo = (id: string, minute: number, values = {}) => ({
		id,
		storageConnectionId: 'storage',
		uploadedBy: 'owner',
		status: 'ready' as const,
		storageRef: `/samples/${id}`,
		fileName: `${id}.jpg`,
		mimeType: 'image/jpeg',
		size: 1,
		checksum: id,
		takenAt: at(minute),
		...values
	});
	const photos = [
		photo('c', 2, { uploadedBy: 'shy', thumbFileId: 'thumb-c' }),
		photo('b', 1),
		photo('a', 1, {
			thumbFileId: 'thumb-a',
			exif: { camera: 'Test', latitude: 0, longitude: 100 }
		}),
		photo('d', 3),
		photo('broken', 0, { status: 'missing', thumbFileId: 'thumb-broken' }),
		photo('hidden', 0)
	];
	await db.insert(schema.photo).values(photos);
	await db.insert(schema.albumPhoto).values(
		[
			...['a', 'b', 'c', 'd', 'broken'].map((id) => ['open', id]),
			['secret', 'hidden'],
			['secret', 'a']
		].map(([albumId, photoId]) => ({
			albumId,
			photoId,
			checksum: photoId,
			takenAt: photos.find(({ id }) => id === photoId)!.takenAt,
			addedBy: 'owner'
		}))
	);
	await db.insert(schema.section).values([
		{ id: 'late', albumId: 'open', slug: 'late', name: 'Late', position: 2 },
		{ id: 'early', albumId: 'open', slug: 'early', name: 'Early', position: 1 },
		{ id: 'empty', albumId: 'open', slug: 'empty', name: 'Empty' },
		{ id: 'last', albumId: 'open', slug: 'last', name: 'Last', position: 3 },
		{ id: 'plain', albumId: 'open', slug: 'plain', name: 'Plain', position: 4 }
	]);
	await db.insert(schema.photoSection).values([
		{ albumId: 'open', sectionId: 'early', photoId: 'a' },
		{ albumId: 'open', sectionId: 'late', photoId: 'c' },
		{ albumId: 'open', sectionId: 'late', photoId: 'a' },
		{ albumId: 'open', sectionId: 'empty', photoId: 'broken' },
		{ albumId: 'open', sectionId: 'last', photoId: 'broken' },
		{ albumId: 'open', sectionId: 'last', photoId: 'd' },
		{ albumId: 'open', sectionId: 'last', photoId: 'c' },
		{ albumId: 'open', sectionId: 'plain', photoId: 'd' }
	]);
});
afterAll(() => d1.close());

test('finds an album by slug or ID, and a slug wins', async () => {
	expect((await getAlbum(db, 'open-slug', false))?.id).toBe('open');
	expect(await getAlbum(db, 'link', false)).toMatchObject({ slug: 'link-slug', hidden: false });
	expect((await getAlbum(db, 'open', false))?.id).toBe('other');
	expect(await getAlbum(db, 'nothing', true)).toBeUndefined();
});

test('counts only photos that are ready, and leaves out empty sections', async () => {
	const album = await getAlbum(db, 'open-slug', false);
	expect(album?.photos).toBe(4);
	expect(album?.sections.map(({ slug, photos }) => [slug, photos])).toEqual([
		['early', 1],
		['late', 2],
		['last', 2],
		['plain', 1]
	]);
	// The first photo that is ready and has a small copy.
	expect(album?.sections.map(({ thumbUrl }) => thumbUrl)).toEqual([
		'/thumb/a',
		'/thumb/a',
		'/thumb/c',
		null
	]);
});

test('hides a hidden album and what is only in it, except from staff', async () => {
	for (const name of ['secret', 'secret-slug']) {
		expect(await getAlbum(db, name, false)).toBeUndefined();
		expect(await listPhotos(db, name, false, {})).toBeUndefined();
		expect(await getAlbum(db, name, true)).toMatchObject({ id: 'secret', hidden: true });
	}
	expect(await getPhoto(db, 'hidden', false)).toBeUndefined();
	expect(await getOriginal(db, 'hidden', false)).toBeUndefined();
	expect((await getPhoto(db, 'hidden', true))?.id).toBe('hidden');
	// This one is in an open album too.
	expect((await getOriginal(db, 'a', false))?.fileName).toBe('a.jpg');
	expect(await getPhoto(db, 'broken', true)).toBeUndefined();
});

test('lets only staff who are not suspended see hidden albums', () => {
	expect(canSeeHidden(null)).toBe(false);
	expect(canSeeHidden({ role: 'user', suspendedAt: null })).toBe(false);
	expect(canSeeHidden({ role: 'staff', suspendedAt: null })).toBe(true);
	expect(canSeeHidden({ role: 'admin', suspendedAt: new Date() })).toBe(false);
});

test('lists photos by time, in pages, and finds the page of one photo', async () => {
	const ids = async (filter: Parameters<typeof listPhotos>[3]) => {
		const list = await listPhotos(db, 'open-slug', false, filter);
		return list && [list.page, list.pages, ...list.photos.map(({ id }) => id)];
	};
	expect(await ids({})).toEqual([1, 1, 'd', 'c', 'b', 'a']);
	expect(await ids({ sort: 'newest' })).toEqual([1, 1, 'd', 'c', 'b', 'a']);
	expect(await ids({ sort: 'oldest' })).toEqual([1, 1, 'a', 'b', 'c', 'd']);
	expect(await ids({ limit: 3, page: 2 })).toEqual([2, 2, 'a']);
	expect(await ids({ limit: 3, page: 2, sort: 'oldest' })).toEqual([2, 2, 'd']);
	expect(await ids({ section: 'late' })).toEqual([1, 1, 'c', 'a']);
	expect(await ids({ section: 'nothing' })).toEqual([1, 0]);
	// a and b were taken at the same time.
	expect(await ids({ limit: 1, photo: 'a' })).toEqual([4, 4, 'a']);
	expect(await ids({ limit: 1, photo: 'b' })).toEqual([3, 4, 'b']);
	expect(await ids({ limit: 1, photo: 'a', sort: 'oldest' })).toEqual([1, 4, 'a']);
	expect(await ids({ limit: 1, photo: 'b', sort: 'oldest' })).toEqual([2, 4, 'b']);
	expect(await ids({ limit: 1, photo: 'c', section: 'late' })).toEqual([1, 2, 'c']);
	expect(await ids({ photo: 'd', section: 'late' })).toBeUndefined();
	expect(await ids({ photo: 'hidden' })).toBeUndefined();
});

test('names the uploader in the list, unless that person does not want to be named', async () => {
	const list = await listPhotos(db, 'open-slug', false, {});
	const names = Object.fromEntries(list!.photos.map((photo) => [photo.id, photo.uploader?.name]));
	expect(names).toMatchObject({ a: 'Owner', c: undefined });
});

test('shows the place and the uploader, unless that person does not want to be named', async () => {
	const photo = await getPhoto(db, 'a', false);
	expect(photo?.location).toEqual({ latitude: 0, longitude: 100 });
	expect(photo?.camera).toEqual({ camera: 'Test' });
	expect(photo?.uploader).toEqual({ name: 'Owner', username: 'owner', avatarUrl: null });
	expect((await getPhoto(db, 'c', false))?.uploader).toBeNull();
});

test('keeps the favorites of each person apart', async () => {
	for (const id of ['d', 'a', 'a']) {
		expect(await setFavorite(db, id, false, 'shy', true)).toEqual({ favorite: true });
	}
	await setFavorite(db, 'b', false, 'owner', true);
	// Not for what this person cannot see.
	expect(await setFavorite(db, 'hidden', false, 'shy', true)).toBeUndefined();
	expect(await setFavorite(db, 'nothing', true, 'shy', true)).toBeUndefined();

	const favorites = async (viewer?: string, filter = {}) => {
		const list = await listPhotos(db, 'open-slug', false, { favorites: true, ...filter }, viewer);
		return list?.photos.map(({ id }) => id);
	};
	expect(await favorites('shy')).toEqual(['d', 'a']);
	expect(await favorites('shy', { section: 'late' })).toEqual(['a']);
	expect(await favorites('shy', { photo: 'b' })).toBeUndefined();
	expect(await favorites('owner')).toEqual(['b']);
	expect(await favorites()).toEqual([]);
	expect((await getAlbum(db, 'open-slug', false, 'shy'))?.favorites).toBe(2);
	expect(await getAlbum(db, 'open-slug', false)).toMatchObject({ photos: 4, favorites: 0 });
	const all = await listPhotos(db, 'open-slug', false, {}, 'shy');
	expect(all?.photos.map(({ favorite }) => favorite)).toEqual([true, false, false, true]);

	expect(await setFavorite(db, 'a', false, 'shy', false)).toEqual({ favorite: false });
	expect(await favorites('shy')).toEqual(['d']);
	expect(await favorites('owner')).toEqual(['b']);
});

test('keeps a section and its photos inside one album', async () => {
	await expect(
		db
			.insert(schema.photoSection)
			.values({ albumId: 'secret', sectionId: 'early', photoId: 'hidden' })
	).rejects.toThrow();
});

test('finds the small copies of a photo, but only for one that everyone may see', async () => {
	expect(await getCopies(db, 'a')).toEqual({ thumbUrl: '/thumb/a', previewUrl: null });
	expect(await getCopies(db, 'hidden')).toBeUndefined();
	expect(await getCopies(db, 'broken')).toBeUndefined();
});

test('finds the originals to put in a ZIP, but only those of the album', async () => {
	const names = async (album: string, ids: string[], seeHidden = false) =>
		(await getOriginals(db, album, ids, seeHidden))?.originals.map(({ fileName }) => fileName);
	// More than the 100 values that D1 takes in a query.
	const many = Array.from({ length: 150 }, (_, index) => `none-${index}`);
	expect(await names('open-slug', ['c', 'a', 'broken', 'hidden', ...many])).toEqual([
		'a.jpg',
		'c.jpg'
	]);
	expect(await names('open-slug', many)).toBeUndefined();
	expect(await names('secret-slug', ['hidden'])).toBeUndefined();
	expect(await names('secret-slug', ['hidden'], true)).toEqual(['hidden.jpg']);
});

test('names a download safely, in any language', () => {
	expect(attachment('งาน "1".jpg')).toBe(
		`attachment; filename="___ _1_.jpg"; filename*=UTF-8''%E0%B8%87%E0%B8%B2%E0%B8%99%20%221%22.jpg`
	);
	expect(attachment('a\r\nb.jpg')).not.toMatch(/[\r\n]/);
});
