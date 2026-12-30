import { expect, test } from 'vitest';
import { PhotoChanges } from './photo-changes.svelte';
import { StudioPhotos } from './studio-photos.svelte';

const photo = (id: string, minute: number, ...sections: string[]) => ({
	id,
	name: `${id}.jpg`,
	thumbUrl: null,
	takenAt: new Date(Date.UTC(2026, 0, 1, 0, minute)).toISOString(),
	sections,
	canDelete: true
});
const ids = ({ shown }: StudioPhotos) => shown.map(({ id }) => id).join('');

test('puts a new photo at the time it was taken', () => {
	const photos = new StudioPhotos(
		'a',
		{},
		{
			photos: [photo('a', 1), photo('c', 3)],
			next: null,
			total: 2
		},
		'oldest'
	);
	photos.add(photo('b', 2));
	photos.add(photo('d', 4));
	photos.add(photo('b', 2));
	expect([ids(photos), photos.total]).toEqual(['abcd', 4]);
});

test('only counts a new photo that belongs further down', () => {
	const photos = new StudioPhotos(
		'a',
		{},
		{ photos: [photo('a', 1)], next: 'x', total: 5 },
		'oldest'
	);
	photos.add(photo('z', 9));
	expect([ids(photos), photos.total]).toEqual(['a', 6]);
});

test('shows what will be in a list once the changes are saved', () => {
	const changes = new PhotoChanges();
	const [a, b, z] = [photo('a', 1), photo('b', 2), photo('z', 9)];
	const all = new StudioPhotos('a', {}, { photos: [a, b], next: 'x', total: 5 }, 'oldest', changes);
	const unsorted = new StudioPhotos(
		'a',
		{ unsorted: true },
		{ photos: [a, b, z], next: null, total: 3 },
		'oldest',
		changes
	);
	const stage = new StudioPhotos(
		'a',
		{ section: 'stage' },
		{ photos: [photo('c', 3, 'stage')], next: null, total: 1 },
		'oldest',
		changes
	);
	changes.put([b, z], 'stage', true);
	expect([ids(all), all.total]).toEqual(['ab', 5]);
	expect(all.shown[1].sections).toEqual(['stage']);
	expect([ids(unsorted), unsorted.total]).toEqual(['a', 1]);
	expect([ids(stage), stage.total]).toEqual(['bcz', 3]);

	// Back to how it is saved is no change.
	changes.put([stage.shown[0]], 'stage', false);
	expect([ids(unsorted), ids(stage)]).toEqual(['ab', 'cz']);
	// A photo that was deleted has nothing left to save.
	expect(changes.changed).toBe(true);
	changes.forget(['z']);
	expect([ids(stage), changes.changed]).toEqual(['c', false]);
	changes.reset();
	expect([ids(all), all.total, stage.total, changes.changed]).toEqual(['ab', 5, 1, false]);
});

test('has the newest photo first when that was asked for', () => {
	const photos = new StudioPhotos(
		'a',
		{},
		{ photos: [photo('c', 3), photo('b', 2)], next: 'x', total: 4 },
		'newest'
	);
	photos.add(photo('d', 4));
	photos.add(photo('a', 0));
	expect([ids(photos), photos.total]).toEqual(['dcb', 6]);
});
