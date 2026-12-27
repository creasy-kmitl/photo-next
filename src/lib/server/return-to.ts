const base = 'http://site.invalid';

/**
 * Where to send someone after login. Returns `value` only when it is a page on this site,
 * otherwise the home page, so a login link can never lead to another website.
 */
export function safeReturnTo(value: unknown) {
	if (typeof value !== 'string' || !value.startsWith('/') || !URL.canParse(value, base)) return '/';
	const { origin, pathname, search, hash } = new URL(value, base);
	// '/\\evil.com' changes the origin. '/.//evil.com' keeps it, but its path is '//evil.com'.
	if (origin !== base || pathname.startsWith('//')) return '/';
	if (pathname === '/login' || pathname.startsWith('/api/')) return '/';
	return pathname + search + hash;
}

export const loginPath = (returnTo: string) => `/login?returnTo=${encodeURIComponent(returnTo)}`;
