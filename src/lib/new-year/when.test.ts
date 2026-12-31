import { describe, expect, it } from 'vitest';
import { newYearAt, previewSeconds } from './when';

const at = (...date: [number, number, number, number?, number?, number?]) =>
	newYearAt(new Date(...date).getTime());

describe('newYearAt', () => {
	it('shows nothing before the last minute', () => {
		expect(at(2026, 11, 31, 23, 58, 59)).toMatchObject({ counting: false, bar: false });
		expect(at(2026, 11, 31, 12)).toMatchObject({ soon: false, fireworks: false });
	});

	it('counts the last 60 seconds and stays for the fireworks', () => {
		expect(at(2026, 11, 31, 23, 59, 0)).toMatchObject({ counting: true, bar: false });
		expect(at(2026, 11, 31, 23, 59, 59)).toMatchObject({ counting: true, bar: false });
		expect(at(2027, 0, 1, 0, 0, 0)).toMatchObject({ counting: true, bar: true, fireworks: true });
		expect(at(2027, 0, 1, 0, 0, 14)).toMatchObject({ counting: false, bar: true });
	});

	it('ends the fireworks after 3 January and the bar after 7 January', () => {
		expect(at(2027, 0, 3, 23, 59, 59)).toMatchObject({ bar: true, fireworks: true });
		expect(at(2027, 0, 4)).toMatchObject({ bar: true, fireworks: false });
		expect(at(2027, 0, 7, 23, 59, 59)).toMatchObject({ bar: true });
		expect(at(2027, 0, 8)).toMatchObject({ bar: false, next: undefined });
	});

	it('says how long nothing changes', () => {
		expect(at(2026, 11, 31, 23, 58, 0).next).toBe(60_000);
		expect(at(2026, 11, 31, 23, 59, 50).next).toBe(10_000);
	});
});

describe('previewSeconds', () => {
	it('reads the seconds to start from', () => {
		expect(previewSeconds('?newyear=10')).toBe(10);
		expect(previewSeconds('?q=a&newyear=0')).toBe(0);
		expect(previewSeconds('?newyear=99')).toBe(60);
	});

	it('leaves everything else alone', () => {
		for (const search of ['', '?newyear=', '?newyear=-1', '?newyear=soon', '?newyear=1.5'])
			expect(previewSeconds(search)).toBeUndefined();
	});
});
