import { expect, test } from 'vitest';
import { isTooLarge, photoType } from './photo-type';

const bytes = (text: string) => Uint8Array.from(text, (letter) => letter.charCodeAt(0));

test('tells photos by what is in them', () => {
	expect(photoType(bytes('\xff\xd8\xff\xe0'))).toBe('image/jpeg');
	expect(photoType(bytes('\x89PNG\r\n\x1a\n'))).toBe('image/png');
	expect(photoType(bytes('RIFF....WEBPVP8 '))).toBe('image/webp');
	expect(photoType(bytes('\0\0\0\x18ftypheic'))).toBe('image/heic');
	for (const other of ['', 'GIF89a', '\0\0\0\x18ftypavif', '\0\0\0\x18ftypmp42', '%PDF-1.7'])
		expect(photoType(bytes(other)), other).toBeUndefined();
});

test('knows the largest size of each type', () => {
	const mb = 1024 ** 2;
	expect(isTooLarge('image/jpeg', 50 * mb)).toBe(false);
	expect(isTooLarge('image/jpeg', 50 * mb + 1)).toBe(true);
	expect(isTooLarge('image/heic', 20 * mb + 1)).toBe(true);
});
