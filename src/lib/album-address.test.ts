import { expect, test } from 'vitest';
import { albumAddress, readAlbumAddress } from './album-address';

const read = (address: string) => readAlbumAddress(new URL(address, 'https://photo.example'));

test.each(['/', '/?q=music&category=concert&sort=photos&page=2', '/?sort=oldest'])(
	'reads back %s',
	(address) => {
		expect(albumAddress(read(address))).toBe(address);
	}
);

test('replaces what makes no sense with the default', () => {
	expect(read('/?q=++&sort=nonsense&page=-1')).toEqual({
		q: '',
		category: '',
		sort: 'newest',
		page: 1
	});
	expect(read('/?page=1e9').page).toBe(10_000);
});
