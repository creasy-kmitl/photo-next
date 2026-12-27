import { expect, test } from 'vitest';
import { PhotoSelection } from './photo-selection';

test('a range goes from the last photo, either way, and can shrink', () => {
	const selection = new PhotoSelection();
	selection.toggle(1);
	selection.toggle(5);
	selection.extendTo(8);
	expect(selection.places).toEqual([1, 5, 6, 7, 8]);
	selection.extendTo(6);
	expect(selection.places).toEqual([1, 5, 6]);
	selection.extendTo(3);
	expect(selection.places).toEqual([1, 3, 4, 5]);
	// What was chosen before the range stays when the range has been over it.
	selection.extendTo(0);
	selection.extendTo(4);
	expect(selection.places).toEqual([1, 4, 5]);
});

test('the first range can start at a photo that nobody chose', () => {
	const selection = new PhotoSelection();
	selection.extendTo(4, 2);
	expect(selection.places).toEqual([2, 3, 4]);
	const alone = new PhotoSelection();
	alone.extendTo(4);
	expect(alone.places).toEqual([4]);
});

test('takes one photo out of all of them', () => {
	const selection = new PhotoSelection();
	selection.all(4);
	expect(selection.size).toBe(4);
	selection.toggle(2);
	expect(selection.places).toEqual([0, 1, 3]);
});
