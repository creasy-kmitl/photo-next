// Google refuses to log anyone in from the browser inside another app, and passkeys rarely work
// there, so the login page sends people to their own browser first.

const apps: [name: string, pattern: RegExp][] = [
	['LINE', /\bLine\//],
	['Messenger', /MessengerForiOS|FB_IAB\/(Orca|MESSENGER)/i],
	['Facebook', /FBAN|FBAV|FB_IAB/],
	['Threads', /Barcelona/],
	['Instagram', /Instagram/],
	['TikTok', /musical_ly|BytedanceWebview|TikTok|trill_/i],
	['X', /Twitter/],
	['WeChat', /MicroMessenger/],
	['LinkedIn', /LinkedInApp/],
	['Snapchat', /Snapchat/]
];

/** The app whose built-in browser this is. The name is empty for an Android app we do not know. */
export function inAppBrowser(userAgent: string): { app: string } | null {
	const known = apps.find(([, pattern]) => pattern.test(userAgent));
	if (known) return { app: known[0] };
	return /Android.*; wv\)/.test(userAgent) ? { app: '' } : null;
}

/** A link that leaves the app's own browser and opens `url` in the person's browser. */
export function openOutsideLink(url: URL, userAgent: string) {
	if (inAppBrowser(userAgent)?.app === 'LINE') {
		const link = new URL(url);
		link.searchParams.set('openExternalBrowser', '1');
		return link.href;
	}
	if (/Android/.test(userAgent)) {
		const scheme = url.protocol.slice(0, -1);
		return `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=${scheme};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`;
	}
	// Works on iOS, though Apple does not document it. The page also offers the link to copy.
	if (/iPhone|iPad|iPod/.test(userAgent)) return `x-safari-${url.href}`;
	return url.href;
}
