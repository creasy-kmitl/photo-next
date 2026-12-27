import { expect, test } from 'vitest';
import { inAppBrowser, openOutsideLink } from './in-app-browser';

const iPhone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15';
const android = 'Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Chrome/140.0';
const facebookOnIPhone = `${iPhone} (KHTML, like Gecko) Mobile/22F76 [FBAN/FBIOS;FBAV/520.0]`;
const facebookOnAndroid = `${android} Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/520.0;]`;
const line = `${iPhone} (KHTML, like Gecko) Mobile/15E148 Safari Line/15.8.0`;

test.each([
	[facebookOnIPhone, 'Facebook'],
	[facebookOnAndroid, 'Facebook'],
	[`${iPhone} Mobile/22F76 [FBAN/MessengerForiOS;FBAV/520.0]`, 'Messenger'],
	[`${android} Mobile Safari/537.36 [FB_IAB/Orca-Android;FBAV/520.0;]`, 'Messenger'],
	[`${iPhone} Mobile/22F76 Instagram 390.0.0.28.85 (iPhone17,1)`, 'Instagram'],
	[`${iPhone} Mobile/22F76 musical_ly_40.1.0 BytedanceWebview/d8a21c6`, 'TikTok'],
	[line, 'LINE'],
	[`${android} Mobile Safari/537.36`, '']
])('sees the app in %s', (userAgent, app) => {
	expect(inAppBrowser(userAgent)).toEqual({ app });
});

test.each([
	`${iPhone} (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1`,
	`${iPhone} (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1`,
	// The site opened from the home screen has no "Safari" in its name.
	`${iPhone} (KHTML, like Gecko) Mobile/15E148`,
	'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36',
	'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36',
	''
])('leaves a normal browser alone: %s', (userAgent) => {
	expect(inAppBrowser(userAgent)).toBeNull();
});

test('opens the same address outside each kind of app', () => {
	const url = new URL('https://photo.example/login?returnTo=%2Falbum%2Fa%3Fpage%3D2');
	expect(openOutsideLink(url, line)).toBe(`${url.href}&openExternalBrowser=1`);
	expect(openOutsideLink(url, facebookOnIPhone)).toBe(`x-safari-${url.href}`);
	expect(openOutsideLink(url, facebookOnAndroid)).toBe(
		'intent://photo.example/login?returnTo=%2Falbum%2Fa%3Fpage%3D2#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end'
	);
});
