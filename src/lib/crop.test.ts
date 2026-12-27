import { expect, test } from 'vitest';
import { closestZoom, moveCrop, widestCrop, zoomCrop, zoomOf } from './crop';

const picture = { width: 1200, height: 800 };
const widest = widestCrop(picture);

test('starts with the largest square in the middle', () => {
	expect(widest).toEqual({ x: 200, y: 0, size: 800 });
	expect(widestCrop({ width: 300, height: 900 })).toEqual({ x: 0, y: 300, size: 300 });
});

test('moves, and stops at the edges', () => {
	expect(moveCrop(widest, picture, 0.1, 0.1)).toEqual({ x: 280, y: 0, size: 800 });
	expect(moveCrop(widest, picture, 5, 0).x).toBe(400);
	expect(moveCrop(widest, picture, -5, 0).x).toBe(0);
});

test('zooms around the middle, within the limits', () => {
	const closer = zoomCrop(widest, picture, 2);
	expect(closer).toEqual({ x: 400, y: 200, size: 400 });
	expect(zoomOf(closer, picture)).toBe(2);
	expect(zoomOf(zoomCrop(closer, picture, 99), picture)).toBe(closestZoom);
	expect(zoomCrop(closer, picture, 0)).toEqual(widest);
});

test('stays inside the picture when it zooms out at an edge', () => {
	const corner = moveCrop(zoomCrop(widest, picture, 4), picture, 9, 9);
	expect(corner).toEqual({ x: 1000, y: 600, size: 200 });
	expect(zoomCrop(corner, picture, 1)).toEqual({ x: 400, y: 0, size: 800 });
});
