import { expect, test } from 'vitest';
import { deviceName } from './device-name';

test('names the browser and the device', () => {
	const webkit = 'AppleWebKit/605.1.15 (KHTML, like Gecko)';
	for (const [userAgent, browser, system, phone] of [
		[
			`Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) ${webkit} Version/19.0 Mobile/15E148 Safari/604.1`,
			'Safari',
			'iPhone',
			true
		],
		[
			`Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) ${webkit} CriOS/140.0 Mobile/15E148 Safari/604.1`,
			'Chrome',
			'iPhone',
			true
		],
		[
			'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0',
			'Edge',
			'Windows',
			false
		],
		[
			'Mozilla/5.0 (Linux; Android 15; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
			'Chrome',
			'Android',
			true
		],
		[
			'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:140.0) Gecko/20100101 Firefox/140.0',
			'Firefox',
			'Mac',
			false
		],
		['curl/8', null, null, false],
		[null, null, null, false]
	] as const)
		expect(deviceName(userAgent)).toEqual({ browser, system, phone });
});
