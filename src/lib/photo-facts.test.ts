import { expect, test } from 'vitest';
import { cameraName, momentTaken, photoFacts } from './photo-facts';

test('names a camera once', () => {
	expect(cameraName('Canon', 'Canon EOS R6')).toBe('Canon EOS R6');
	expect(cameraName('NIKON CORPORATION', 'NIKON Z 6')).toBe('NIKON Z 6');
	expect(cameraName('SONY', 'ILCE-7M4')).toBe('SONY ILCE-7M4');
	expect(cameraName('Apple', 'iPhone 17')).toBe('Apple iPhone 17');
	expect(cameraName('', '')).toBe('');
});

test('reads when a photo was taken', () => {
	const now = Date.UTC(2026, 11, 27);
	const read = (date: string, offset?: string, fraction?: string) =>
		momentTaken(date, offset, fraction, now);
	expect(read('2026:08:20 19:30:00', '+07:00')).toBe('2026-08-20T12:30:00.000Z');
	expect(read('2026:08:20 19:30:00', '+07:00', '25')).toBe('2026-08-20T12:30:00.250Z');
	expect(read('2026:08:20 19:30:00')).toBe(new Date('2026-08-20T19:30:00').toISOString());
	for (const wrong of ['', '0000:00:00 00:00:00', '1980:01:01 00:00:00', '2027:03:01 00:00:00'])
		expect(read(wrong, '+07:00'), wrong).toBeUndefined();
});

test('a file without camera data is fine', async () => {
	expect(await photoFacts(new TextEncoder().encode('not a photo').buffer)).toEqual({ exif: {} });
});
