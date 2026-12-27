import { expect, test } from 'vitest';
import { safeReturnTo } from './return-to';

test.each([
	'/',
	'/album/a',
	'/album/a?section=stage&page=2#photo-7',
	'/albums?category=%E0%B8%87%E0%B8%B2%E0%B8%99'
])('keeps %s', (path) => {
	expect(safeReturnTo(path)).toBe(path);
});

test('encodes a Thai address', () => {
	expect(safeReturnTo('/album/งาน')).toBe('/album/%E0%B8%87%E0%B8%B2%E0%B8%99');
});

test.each([
	null,
	'',
	'album/a',
	'https://evil.com/album/a',
	'//evil.com',
	'/\\evil.com',
	'/\t/evil.com',
	'/.//evil.com',
	'/album/..//evil.com',
	'javascript:alert(1)',
	'/login?returnTo=/album/a',
	'/api/auth/sign-out'
])('sends %j to the home page', (value) => {
	expect(safeReturnTo(value)).toBe('/');
});
