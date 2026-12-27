import { expect, test } from 'vitest';
import { longestSlug, slugify, slugPattern } from './slug';

test('makes a name ready for an address', () => {
	expect(slugify('Freshy Night 2026')).toBe('freshy-night-2026');
	expect(slugify('  Café & Crêpes!  ')).toBe('cafe-crepes');
	expect(slugify('Photo Walk ย่านเมืองเก่า')).toBe('photo-walk');
	// Only a number is left of these, which says nothing.
	expect(slugify('ดนตรีในสวน ครั้งที่ 8')).toBe('');
	expect(slugify('กีฬาสี')).toBe('');
});

test('always makes one that fits the pattern', () => {
	const long = slugify('word '.repeat(40));
	expect(long.length).toBeLessThanOrEqual(longestSlug);
	expect(long).toMatch(new RegExp(slugPattern));
});
