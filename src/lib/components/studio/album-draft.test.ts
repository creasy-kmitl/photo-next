import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AlbumDraft } from './album-draft.svelte';
import type { StudioAlbum } from './types';

const photo = (id: string, ...sections: string[]) => ({
	id,
	name: `${id}.jpg`,
	thumbUrl: `/${id}.jpg`,
	takenAt: '2026-01-01T00:00:00.000Z',
	sections,
	canDelete: true
});
const saved: StudioAlbum = {
	id: 'one',
	slug: 'one',
	name: 'One',
	nameEn: null,
	description: null,
	descriptionEn: null,
	date: null,
	category: null,
	visibility: 'hide',
	faceSearch: false,
	coverUrl: null,
	logoUrl: null,
	storage: 'active',
	ownStorage: true,
	canEdit: true,
	canManage: true,
	canOpenFaces: true,
	isHelper: false,
	photos: 4,
	unsorted: 2,
	tags: [],
	sections: [
		{ slug: 'stage', name: 'Stage', nameEn: null, photos: 2 },
		{ slug: 'crowd', name: 'Crowd', nameEn: null, photos: 0 }
	]
};

let requests: string[];
let failing: string | undefined;
beforeEach(() => {
	requests = [];
	failing = undefined;
	vi.stubGlobal('location', { origin: 'http://localhost' });
	const answer = (input: string | URL, init: RequestInit = {}) => {
		const { pathname } = new URL(input, 'http://localhost');
		const method = init.method ?? 'GET';
		const line = `${method} ${pathname.replace(/^.*\/albums\/one/, '') || '/'} ${typeof init.body === 'string' ? init.body : ''}`;
		if (method !== 'GET') requests.push(line.trim());
		if (failing && line.includes(failing)) return Response.json({ code: 'x' }, { status: 500 });
		if (method === 'GET')
			return Response.json({ photos: [photo('a', 'stage'), photo('b', 'stage')], next: null });
		return Response.json(method === 'POST' ? { slug: 'made' } : {});
	};
	vi.stubGlobal('fetch', (...args: Parameters<typeof answer>) => Promise.resolve(answer(...args)));
});
afterEach(() => vi.unstubAllGlobals());

const names = ({ album }: AlbumDraft) =>
	album.sections.map(({ name, photos }) => `${name} ${photos}`).join(', ');

test('sends nothing until it is saved, and undoing goes back', async () => {
	const draft = new AlbumDraft(
		() => saved,
		() => Promise.resolve()
	);
	draft.set('name', 'Two');
	draft.set('visibility', 'publish');
	draft.photos.put([photo('c'), photo('d')], draft.sections.add('New'), true);
	draft.sections.move(2, -2);
	await draft.removeSection('stage');
	expect(names(draft)).toBe('New 2, Crowd 0');
	expect(draft.album).toMatchObject({ photos: 4, unsorted: 2 });
	expect([requests, draft.changed]).toEqual([[], true]);

	draft.reset();
	expect([draft.changed, names(draft), draft.album.unsorted]).toEqual([
		false,
		'Stage 2, Crowd 0',
		2
	]);
});

test('saves everything, and shows the album to people last', async () => {
	let album = saved;
	const draft = new AlbumDraft(
		() => album,
		() => {
			album = {
				...saved,
				name: 'Two',
				visibility: 'publish',
				sections: [
					{ slug: 'made', name: 'New', nameEn: null, photos: 2 },
					{ slug: 'crowd', name: 'Crowd', nameEn: null, photos: 0 }
				]
			};
			return Promise.resolve();
		}
	);
	draft.set('name', 'Two');
	draft.set('visibility', 'publish');
	draft.photos.put([photo('c'), photo('d')], draft.sections.add('New'), true);
	draft.sections.move(2, -2);
	await draft.removeSection('stage');
	expect(await draft.save()).toBe(true);
	expect(requests).toEqual([
		'PATCH / {"name":"Two"}',
		'POST /sections {"name":"New","nameEn":null}',
		'DELETE /sections/stage',
		'PUT /sections {"sections":["made","crowd"]}',
		'PATCH /sections/made/photos {"add":["c","d"],"remove":[]}',
		'PATCH / {"visibility":"publish"}'
	]);
	expect([draft.changed, names(draft)]).toEqual([false, 'New 2, Crowd 0']);
});

test('keeps what was not saved, and does not show the album then', async () => {
	let album = saved;
	const draft = new AlbumDraft(
		() => album,
		() => {
			album = {
				...saved,
				sections: [...saved.sections, { slug: 'made', name: 'New', nameEn: null, photos: 0 }]
			};
			return Promise.resolve();
		}
	);
	draft.set('visibility', 'publish');
	draft.photos.put([photo('c')], draft.sections.add('New'), true);
	failing = '/sections/made/photos';
	expect(await draft.save()).toBe(false);
	expect([draft.failed, draft.changed, names(draft)]).toEqual([
		true,
		true,
		'Stage 2, Crowd 0, New 1'
	]);
	expect(requests.some((line) => line.includes('visibility'))).toBe(false);

	// The section is there now, so only the rest is sent.
	failing = undefined;
	requests = [];
	expect(await draft.save()).toBe(true);
	expect(requests).toEqual([
		'PATCH /sections/made/photos {"add":["c"],"remove":[]}',
		'PATCH / {"visibility":"publish"}'
	]);
});

test('deletes photos at once, and keeps everything else that is not saved', async () => {
	let album = saved;
	const draft = new AlbumDraft(
		() => album,
		() => {
			album = { ...saved, photos: 3, unsorted: 1 };
			return Promise.resolve();
		}
	);
	draft.set('name', 'Two');
	draft.photos.put([photo('c'), photo('d')], draft.sections.add('New'), true);
	draft.useAsCover(photo('d'));
	expect(draft.album.coverUrl).toBe('/d.jpg');
	expect(await draft.deletePhotos(['d'])).toBe(true);
	expect(requests).toEqual(['DELETE /photos {"photos":["d"]}']);
	// The cover that was not saved yet went with its photo.
	expect(draft.album).toMatchObject({ coverUrl: null, photos: 3 });
	expect(draft.get('name')).toBe('Two');
	expect([names(draft), draft.changed]).toEqual(['Stage 2, Crowd 0, New 1', true]);

	draft.reset();
	expect([draft.album.photos, draft.changed]).toEqual([3, false]);
});

test('says when photos could not be deleted, and keeps what was changed about them', async () => {
	const draft = new AlbumDraft(
		() => saved,
		() => Promise.resolve()
	);
	draft.photos.put([photo('c')], draft.sections.add('New'), true);
	draft.useAsCover(photo('c'));
	failing = 'DELETE /photos';
	expect(await draft.deletePhotos(['c'])).toBe(false);
	expect([names(draft), draft.album.coverUrl]).toEqual(['Stage 2, Crowd 0, New 1', '/c.jpg']);
});
