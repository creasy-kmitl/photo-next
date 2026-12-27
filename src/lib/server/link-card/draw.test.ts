import { expect, test } from 'vitest';
import { pngSize } from '../../png';
import { drawable, drawPng, textLine, textMeasure } from './draw';

test('leaves out what the font does not have', () => {
	expect(drawable('  Freshy 🎉 Night\n2026 ')).toBe('Freshy Night 2026');
	expect(drawable('ค่ายน้ำใจ “ครั้งที่ 8” – café')).toBe('ค่ายน้ำใจ “ครั้งที่ 8” – café');
	expect(drawable('祭り')).toBe('');
});

test('escapes what people typed', () => {
	expect(textLine('<b>&', 0, 0, 10)).toContain('>&lt;b&gt;&amp;</text>');
});

test('has a glyph for Thai and English', async () => {
	const measure = await textMeasure(100);
	expect(measure('งาน')).toBeGreaterThan(100);
	expect(measure('Photo')).toBeGreaterThan(200);
	// Tone marks and upper vowels stand above their letter.
	expect(measure('กี่')).toBeLessThan(measure('ก') * 1.3);
	// The letter after ำ stands next to it, not on top.
	expect(measure('น้ำก')).toBeGreaterThan(measure('น้ำ') + measure('ก') * 0.8);
});

test('draws a PNG', async () => {
	const png = await drawPng(
		'<svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"><rect width="30" height="20" /></svg>'
	);
	expect(pngSize(png)).toEqual({ width: 30, height: 20 });
});
