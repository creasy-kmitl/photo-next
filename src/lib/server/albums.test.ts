import { afterAll, beforeAll, expect, test } from 'vitest';
import { openLocalD1 } from '../../../scripts/local-d1';
import { listAlbums, listCategories, listForSitemap, listYears } from './albums';
import { createDb } from './db';
import * as schema from './db/schema';

let d1: Awaited<ReturnType<typeof openLocalD1>>;
let db: ReturnType<typeof createDb>;

const album = (id: string, values: Partial<typeof schema.album.$inferInsert> = {}) => ({
	id,
	slug: id,
	name: id,
	visibility: 'publish' as const,
	storageConnectionId: 'storage',
	createdBy: 'owner',
	...values
});

beforeAll(async () => {
	d1 = await openLocalD1();
	db = createDb(d1.DB);
	await db.insert(schema.user).values({ id: 'owner', name: 'Owner', email: 'owner@example.com' });
	await db
		.insert(schema.storageConnection)
		.values({ id: 'storage', userId: 'owner', provider: 'test', accountId: 'test' });
	await db.insert(schema.category).values([
		{ id: 'sport', slug: 'sport', name: 'กีฬา', nameEn: 'Sports', position: 2 },
		{ id: 'concert', slug: 'concert', name: 'คอนเสิร์ต', position: 1 },
		{ id: 'secret', slug: 'secret', name: 'ลับ', position: 0 }
	]);
	await db
		.insert(schema.tag)
		.values({ id: 'night', slug: 'night', name: 'กลางคืน', nameEn: 'After dark' });
	const upload = (id: string, kind: 'album_thumbnail' | 'album_logo') => ({
		id,
		kind,
		key: id,
		url: `https://cdn.example.com/${id}`,
		mimeType: 'image/webp',
		size: 1,
		uploadedBy: 'owner'
	});
	await db
		.insert(schema.file)
		.values([upload('cover', 'album_thumbnail'), upload('logo', 'album_logo')]);
	await db.insert(schema.album).values([
		album('sports-day', {
			name: 'กีฬาสี',
			nameEn: 'Color Games',
			description: 'ขบวนพาเหรดและกองเชียร์',
			descriptionEn: 'Parade and cheering',
			eventDate: '2026-12-05',
			// 01:00 on 1 January 2027 in Thailand, which is still 2026 in UTC.
			publishedAt: new Date('2026-12-31T18:00:00Z'),
			categoryId: 'sport',
			thumbnailFileId: 'cover',
			logoFileId: 'logo'
		}),
		album('freshy', {
			name: 'Freshy Night',
			eventDate: '2026-09-12',
			categoryId: 'concert',
			publishedAt: new Date('2025-06-01T00:00:00Z')
		}),
		// Made at 01:00 on 1 October in Thailand, which is still September in UTC.
		album('undated', { name: 'No date', createdAt: new Date('2026-09-30T18:00:00Z') }),
		album('same-day', {
			name: '100% fun_night',
			eventDate: '2026-09-12',
			publishedAt: new Date('2025-12-31T16:59:59Z')
		}),
		album('hidden', {
			eventDate: '2026-12-31',
			visibility: 'hide',
			categoryId: 'secret',
			publishedAt: new Date('2020-06-01T00:00:00Z')
		}),
		album('unlisted', { eventDate: '2026-12-30', visibility: 'unlist', categoryId: 'secret' })
	]);
	await db.insert(schema.albumTag).values([
		{ albumId: 'freshy', tagId: 'night' },
		{ albumId: 'hidden', tagId: 'night' }
	]);
	const takenAt = new Date();
	const photos = (['ready', 'ready', 'uploading', 'deleting'] as const).map((status, index) => ({
		id: `photo-${index}`,
		status,
		storageConnectionId: 'storage',
		uploadedBy: 'owner',
		fileName: 'photo.jpg',
		mimeType: 'image/jpeg',
		size: 1,
		checksum: `${index}`,
		takenAt
	}));
	await db.insert(schema.photo).values(photos);
	await db.insert(schema.albumPhoto).values(
		photos.map(({ id, checksum }) => ({
			albumId: 'freshy',
			photoId: id,
			checksum,
			takenAt,
			addedBy: 'owner'
		}))
	);
}, 30_000);
afterAll(() => d1.close());

const slugs = async (filter: Parameters<typeof listAlbums>[1] = {}) =>
	(await listAlbums(db, filter)).albums.map(({ slug }) => slug);

test('lists published albums, newest first', async () => {
	expect(await slugs()).toEqual(['sports-day', 'undated', 'same-day', 'freshy']);
});

test('never finds hidden or unlisted albums', async () => {
	expect(await slugs({ q: 'hidden' })).toEqual([]);
	expect(await slugs({ q: 'unlisted' })).toEqual([]);
	expect(await slugs({ category: 'secret' })).toEqual([]);
	expect(await slugs({ q: 'กลางคืน' })).toEqual(['freshy']);
});

test('searches the name, slug, description, category and tags, and needs every word', async () => {
	expect(await slugs({ q: 'FRESHY กลางคืน' })).toEqual(['freshy']);
	expect(await slugs({ q: 'คอนเสิร์ต' })).toEqual(['freshy']);
	expect(await slugs({ q: 'sports-day' })).toEqual(['sports-day']);
	expect(await slugs({ q: 'พาเหรด' })).toEqual(['sports-day']);
	expect(await slugs({ q: 'freshy กีฬาสี' })).toEqual([]);
	expect(await slugs({ q: 'night', category: 'concert' })).toEqual(['freshy']);
});

test('searches the English texts too, and albums without them are still found', async () => {
	expect(await slugs({ q: 'color games' })).toEqual(['sports-day']);
	expect(await slugs({ q: 'cheering' })).toEqual(['sports-day']);
	expect(await slugs({ q: 'กีฬาสี sports' })).toEqual(['sports-day']);
	expect(await slugs({ q: 'after dark' })).toEqual(['freshy']);
});

test('takes % and _ as plain letters, and long Thai words', async () => {
	expect(await slugs({ q: '100%' })).toEqual(['same-day']);
	expect(await slugs({ q: 'n_n' })).toEqual(['same-day']);
	expect(await slugs({ q: 'ก'.repeat(100) })).toEqual([]);
	expect(await slugs({ q: 'n '.repeat(50) })).toEqual([
		'sports-day',
		'undated',
		'same-day',
		'freshy'
	]);
});

test('sorts by oldest and by most photos', async () => {
	expect(await slugs({ sort: 'oldest' })).toEqual(['freshy', 'same-day', 'undated', 'sports-day']);
	expect(await slugs({ sort: 'photos' })).toEqual(['freshy', 'sports-day', 'undated', 'same-day']);
});

test.each(['newest', 'oldest', 'photos'] as const)(
	'pages through every album once, by %s',
	async (sort) => {
		const seen: string[] = [];
		for (const page of [1, 2, 3, 4]) {
			const result = await listAlbums(db, { sort, page, limit: 1 });
			expect(result).toMatchObject({ total: 4, pages: 4 });
			seen.push(...result.albums.map(({ slug }) => slug));
		}
		expect(seen).toEqual(await slugs({ sort }));
		expect(await slugs({ sort, page: 5, limit: 1 })).toEqual([]);
	}
);

test('counts the albums that match, not all of them', async () => {
	const concerts = await listAlbums(db, { category: 'concert', limit: 1 });
	expect(concerts).toMatchObject({ total: 1, pages: 1 });
	expect(await listAlbums(db, { q: 'hidden' })).toEqual({ albums: [], total: 0, pages: 0 });
});

test('counts only photos that are ready', async () => {
	const { albums } = await listAlbums(db, { q: 'freshy' });
	expect(albums).toEqual([
		{
			slug: 'freshy',
			name: 'Freshy Night',
			nameEn: null,
			description: null,
			descriptionEn: null,
			date: '2026-09-12',
			photos: 2,
			coverUrl: null,
			coverBlurUrl: null,
			logoUrl: null
		}
	]);
});

test('gives the description, cover and logo of an album', async () => {
	const { albums } = await listAlbums(db, { q: 'sports-day' });
	expect(albums[0]).toMatchObject({
		description: 'ขบวนพาเหรดและกองเชียร์',
		coverUrl: 'https://cdn.example.com/cover',
		logoUrl: 'https://cdn.example.com/logo'
	});
});

test('goes by the year an album was posted, in Thai time, or was made if that is unknown', async () => {
	expect(await listYears(db)).toEqual([2027, 2026, 2025]);
	expect(await slugs({ year: 2027 })).toEqual(['sports-day']);
	expect(await slugs({ year: 2026 })).toEqual(['undated']);
	expect(await slugs({ year: 2025 })).toEqual(['same-day', 'freshy']);
	expect(await slugs({ year: 2020 })).toEqual([]);
	expect(await slugs({ year: 2025, category: 'concert', q: 'night' })).toEqual(['freshy']);
	expect(await listAlbums(db, { year: 2025, limit: 1 })).toMatchObject({ total: 2, pages: 2 });
});

test('lists categories in order, without those that have nothing to show', async () => {
	expect(await listCategories(db)).toEqual([
		{ slug: 'concert', name: 'คอนเสิร์ต', nameEn: null },
		{ slug: 'sport', name: 'กีฬา', nameEn: 'Sports' }
	]);
});

test('gives search engines published albums only, with their last change', async () => {
	const before = await listForSitemap(db);
	const slugs = before.map(({ slug }) => slug);
	expect(slugs).toContain('sports-day');
	expect(slugs).not.toContain('hidden');
	expect(slugs).not.toContain('unlisted');

	const added = new Date('2030-01-01T00:00:00Z');
	await db.insert(schema.photo).values({
		id: 'late',
		storageConnectionId: 'storage',
		uploadedBy: 'owner',
		fileName: 'late.jpg',
		mimeType: 'image/jpeg',
		size: 1,
		checksum: 'late',
		takenAt: added
	});
	await db.insert(schema.albumPhoto).values({
		albumId: 'freshy',
		photoId: 'late',
		checksum: 'late',
		takenAt: added,
		addedBy: 'owner',
		createdAt: added
	});
	const changed = (await listForSitemap(db)).filter(({ changedAt }) => +changedAt === +added);
	expect(changed.map(({ slug }) => slug)).toEqual(['freshy']);
});
