import { expect, test } from 'vitest';
import { readNumber } from './read-number';

test('reads a whole number in the range', () => {
	expect(readNumber(' 12 ', 1, 100)).toBe(12);
	expect(readNumber('๑๒', 1, 100)).toBe(12);
	expect(readNumber('0', 0, 100)).toBe(0);
});

test.each(['', '0', '101', '-1', '1.5', '1e2', 'สอง'])('refuses %j', (typed) => {
	expect(readNumber(typed, 1, 100)).toBeUndefined();
});
