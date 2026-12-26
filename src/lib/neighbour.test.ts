import { expect, test } from 'vitest';
import { neighbour, type ArrowKey, type Box } from './neighbour';

const box = (left: number, top: number, height = 10): Box => ({
	left,
	top,
	right: left + 10,
	bottom: top + height
});
const walk = (boxes: Box[], from: number) =>
	(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] satisfies ArrowKey[]).map((key) =>
		neighbour(boxes, from, key)
	);

test('goes to the photo beside this one, and stops at the edges', () => {
	// 0 1 2
	// 3 4
	const squares = [box(0, 0), box(12, 0), box(24, 0), box(0, 12), box(12, 12)];
	expect(walk(squares, 0)).toEqual([undefined, 1, undefined, 3]);
	expect(walk(squares, 4)).toEqual([3, undefined, 1, undefined]);
	expect(walk(squares, 2)).toEqual([1, undefined, undefined, undefined]);
});

test('follows the columns when photos have different heights', () => {
	// The first column has one tall photo. The second has three, and the middle one is beside its middle.
	const columns = [box(0, 0, 34), box(12, 0), box(12, 12), box(12, 24), box(0, 36)];
	expect(walk(columns, 0)).toEqual([undefined, 2, undefined, 4]);
	expect(walk(columns, 3)).toEqual([0, undefined, 2, undefined]);
});
