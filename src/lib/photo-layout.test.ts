import { expect, test } from 'vitest';
import { masonry, readPhotoLayout } from './photo-layout';

test('fills the shortest column, from the left', () => {
	const { places, columns } = masonry([1, 2, 1, 2], 2);
	expect(places).toEqual([
		{ column: 0, above: 0, gaps: 0 },
		{ column: 1, above: 0, gaps: 0 },
		{ column: 1, above: 0.5, gaps: 1 },
		{ column: 0, above: 1, gaps: 1 }
	]);
	expect(columns.map(({ above }) => above)).toEqual([1.5, 1.5]);
});

test('more photos do not move the ones before them', () => {
	const ratios = Array.from({ length: 200 }, (_, i) => [1.5, 0.667, 1, 1.78][(i * 7) % 4]);
	expect(masonry(ratios, 3).places.slice(0, 60)).toEqual(masonry(ratios.slice(0, 60), 3).places);
});

test('an unknown layout is the default', () => {
	expect(readPhotoLayout('masonry')).toBe('masonry');
	expect(readPhotoLayout('squares')).toBe('grid');
	expect(readPhotoLayout(undefined)).toBe('grid');
});
