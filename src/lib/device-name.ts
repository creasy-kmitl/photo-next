export type Device = { browser: string | null; system: string | null; phone: boolean };

// The order matters: most browsers also name the ones they are like.
const browsers = [
	[/\bLine\//, 'LINE'],
	[/\bEdg(e|A|iOS)?\//, 'Edge'],
	[/\bOPR\/|\bOPT\//, 'Opera'],
	[/\bSamsungBrowser\//, 'Samsung Internet'],
	[/\bFirefox\/|\bFxiOS\//, 'Firefox'],
	[/\bChrome\/|\bCriOS\//, 'Chrome'],
	[/\bSafari\//, 'Safari']
] as const;
const systems = [
	[/\biPhone\b/, 'iPhone'],
	[/\biPad\b/, 'iPad'],
	[/\bAndroid\b/, 'Android'],
	[/\bCrOS\b/, 'ChromeOS'],
	[/\bWindows\b/, 'Windows'],
	// An iPad also says this, because it asks for the pages of a computer.
	[/\bMacintosh\b/, 'Mac'],
	[/\bLinux\b/, 'Linux']
] as const;

/** What a browser says about itself, for people to recognise their own devices by. */
export function deviceName(userAgent: string | null | undefined): Device {
	const find = (list: readonly (readonly [RegExp, string])[]) =>
		list.find(([pattern]) => pattern.test(userAgent ?? ''))?.[1] ?? null;
	return {
		browser: find(browsers),
		system: find(systems),
		phone: /\biPhone\b|\bAndroid\b.*\bMobile\b/.test(userAgent ?? '')
	};
}
