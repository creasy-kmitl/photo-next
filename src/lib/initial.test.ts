import { expect, test } from 'vitest';
import { initial } from './initial';

test('takes the first letter that can stand alone', () => {
	expect(initial('dana')).toBe('D');
	expect(initial('ช่างภาพ')).toBe('ช');
	expect(initial('เอก')).toBe('อ');
	expect(initial(' (7) ')).toBe('7');
	expect(initial('⭐')).toBe('');
});
