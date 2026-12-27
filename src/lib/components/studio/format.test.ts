import { expect, test } from 'vitest';
import { showSize } from './format';

test('shows sizes in the unit that fits', () => {
	const sizes = [0, 1, 169_310, 1024 ** 2, 2.7 * 1024 ** 2, 55 * 1024 ** 2, 5 * 1024 ** 3];
	expect(sizes.map(showSize)).toEqual([
		'0 MB',
		'1 KB',
		'166 KB',
		'1 MB',
		'2.7 MB',
		'55 MB',
		'5 GB'
	]);
});
