import { expect, test } from 'vitest';
import { blurBehind, blurPattern, blurSide, toBlur } from './blur';

/** Every pixel has a colour of its own. */
const pixels = (width: number, height: number) => ({
	width,
	height,
	data: Array.from({ length: width * height }, (_, i) => [i, 255 - i, (i * 7) % 256, 255]).flat()
});

test('is a BMP with the same pixels, the first row at the top', () => {
	const url = toBlur(pixels(3, 2));
	const bytes = Uint8Array.from(atob(url.split(',')[1]), (letter) => letter.charCodeAt(0));
	const view = new DataView(bytes.buffer);
	expect(view.getUint32(2, true)).toBe(bytes.length);
	expect([view.getInt32(18, true), view.getInt32(22, true)]).toEqual([3, -2]);
	// Blue, green and red of three pixels, and what fills the row up to whole groups of four.
	expect([...bytes.subarray(54, 66)]).toEqual([0, 255, 0, 7, 254, 1, 14, 253, 2, 0, 0, 0]);
	expect([...bytes.subarray(66, 69)]).toEqual([21, 252, 3]);
});

test('the server takes every size that it can have, and nothing else', () => {
	const pattern = new RegExp(blurPattern);
	for (let width = 1; width <= blurSide; width++)
		for (let height = 1; height <= blurSide; height++)
			expect(toBlur(pixels(width, height))).toMatch(pattern);
	const good = toBlur(pixels(9, 6));
	for (const bad of [
		'',
		'https://example.com/a.bmp',
		good.replace('bmp', 'svg+xml'),
		`${good}") , url("https://example.com`,
		`${good}\n`,
		toBlur(pixels(40, 40))
	])
		expect(bad).not.toMatch(pattern);
});

test('is drawn smoothly in its own shape, above the plain pixels', () => {
	const url = toBlur(pixels(9, 6));
	const style = blurBehind(url)!;
	expect(style).toMatch(/^background: url\("data:image\/svg\+xml,[^"<>#]+"\) center \/ cover, url/);
	expect(style.endsWith(`, url("${url}") center / cover`)).toBe(true);
	const svg = decodeURIComponent(style);
	expect(svg).toContain(`viewBox='0 0 9 6'`);
	expect(svg).toContain(`<image width='9' height='6' filter='url(#b)' href='${url}'/>`);
});

test('without one there is no style', () => {
	expect(blurBehind(null)).toBeUndefined();
});
