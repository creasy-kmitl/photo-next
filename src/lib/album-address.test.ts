import { expect, test } from 'vitest';
import { albumAddress, readAlbumAddress } from './album-address';

const read = (address: string) => readAlbumAddress(new URL(address, 'https://photo.example'));

test.each(['/', '/?q=music&category=concert&year=2025&sort=photos&page=2', '/?sort=oldest'])(
	'reads back %s',
	(address) => {
		expect(albumAddress(read(address))).toBe(address);
	}
);

test('replaces what makes no sense with the default', () => {
	expect(read('/?q=++&year=25&sort=nonsense&page=-1')).toEqual({
		q: '',
		category: '',
		year: undefined,
		sort: 'newest',
		page: 1
	});
	expect(read('/?page=1e9').page).toBe(10_000);
});
