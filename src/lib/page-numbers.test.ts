import { expect, test } from 'vitest';
import { pageNumbers } from './page-numbers';

test('shows every page when there are few', () => {
	expect(pageNumbers(1, 1)).toEqual([1]);
	expect(pageNumbers(7, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
});

test('leaves gaps when there are many', () => {
	expect(pageNumbers(4, 20)).toEqual([1, 2, 3, 4, 5, null, 20]);
	expect(pageNumbers(10, 20)).toEqual([1, null, 9, 10, 11, null, 20]);
	expect(pageNumbers(17, 20)).toEqual([1, null, 16, 17, 18, 19, 20]);
});

test('always includes the first, last and current page, in order', () => {
	for (let page = 1; page <= 12; page++) {
		const numbers = pageNumbers(page, 12).filter((number) => number !== null);
		expect(numbers).toEqual([...new Set(numbers)].sort((a, b) => a - b));
		expect(numbers).toEqual(expect.arrayContaining([1, page, 12]));
	}
});
