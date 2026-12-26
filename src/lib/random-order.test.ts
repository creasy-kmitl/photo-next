import { expect, test } from 'vitest';
import { randomOrder } from './random-order';

const take = (total: number, count: number) => {
	const order = randomOrder(total);
	return Array.from({ length: count }, () => order.next().value);
};

test('shows each once before any again, and never one twice in a row', () => {
	for (const total of [2, 3, 5, 60]) {
		const order = take(total, total * 50);
		for (let round = 0; round < 50; round++) {
			const places = order.slice(round * total, (round + 1) * total);
			expect(new Set(places).size).toBe(total);
			expect(Math.max(...places)).toBe(total - 1);
		}
		expect(order.some((place, i) => i > 0 && place === order[i - 1])).toBe(false);
	}
});

test('is mixed', () => {
	expect(take(200, 200)).not.toEqual(Array.from({ length: 200 }, (_, i) => i));
	expect(take(200, 200)).not.toEqual(take(200, 200));
});

test('works with one', () => {
	expect(take(1, 3)).toEqual([0, 0, 0]);
});
