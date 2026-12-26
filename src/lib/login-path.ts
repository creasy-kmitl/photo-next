type Address = Pick<URL, 'pathname' | 'search'>;

/** The login page, which comes back to this address afterwards. Every link to it uses this. */
export const loginPath = (returnTo: string | Address) =>
	`/login?returnTo=${encodeURIComponent(
		typeof returnTo === 'string' ? returnTo : returnTo.pathname + returnTo.search
	)}`;
