import { expect, test } from 'vitest';
import { toLines } from './lines';

const upTo = (letters: number) => (text: string) => text.length <= letters;

test('keeps short text on one line', () => {
	expect(toLines('Open House', 2, upTo(20))).toEqual(['Open House']);
	expect(toLines('', 2, upTo(20))).toEqual([]);
});

test('breaks between words, also in Thai', () => {
	expect(toLines('Winter Market 2026', 2, upTo(13))).toEqual(['Winter Market', '2026']);
	expect(toLines('ปฐมนิเทศนักศึกษาใหม่', 2, upTo(14))).toEqual(['ปฐมนิเทศ', 'นักศึกษาใหม่']);
});

test('cuts off what does not fit', () => {
	expect(toLines('one two three four five', 2, upTo(9))).toEqual(['one two', 'three fo…']);
	expect(toLines('Llanfairpwllgwyngyll', 2, upTo(8))).toEqual(['Llanfai…']);
	// A vowel or tone mark never stands without its letter.
	expect(toLines('กี่กี่กี่กี่', 1, upTo(8))).toEqual(['กี่กี่…']);
});
