import { expect, test } from 'vitest';
import { StudioPhotos } from './studio-photos.svelte';

const photo = (id: string, minute: number, ...sections: string[]) => ({
	id,
	name: `${id}.jpg`,
	thumbUrl: null,
	takenAt: new Date(Date.UTC(2026, 0, 1, 0, minute)).toISOString(),
	sections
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
		}
	);
	photos.add(photo('b', 2));
	photos.add(photo('d', 4));
	photos.add(photo('b', 2));
	expect([ids(photos), photos.total]).toEqual(['abcd', 4]);
});

test('only counts a new photo that belongs further down', () => {
	const photos = new StudioPhotos('a', {}, { photos: [photo('a', 1)], next: 'x', total: 5 });
	photos.add(photo('z', 9));
	expect([ids(photos), photos.total]).toEqual(['a', 6]);
});

test('photos leave a list they no longer belong to', () => {
	const first = { photos: [photo('a', 1), photo('b', 2)], next: null, total: 2 };
	const unsorted = new StudioPhotos('a', { unsorted: true }, first);
	expect(unsorted.move(['a'], 'stage', true)).toBe(true);
	expect([ids(unsorted), unsorted.total]).toEqual(['b', 1]);
	unsorted.add(photo('c', 3, 'stage'));
	expect(ids(unsorted)).toBe('b');

	const all = new StudioPhotos('a', {}, first);
	expect(all.move(['a'], 'stage', true)).toBe(false);
	expect(all.shown[0].sections).toEqual(['stage']);
	expect(all.move(['a'], 'stage', false)).toBe(false);
	expect(all.shown[0].sections).toEqual([]);
});
