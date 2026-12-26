import { error, redirect, type RequestEvent } from '@sveltejs/kit';
import { isAPIError } from 'better-auth/api';
import { loginPath } from '#lib/login-path.js';
import { createAuth, loginProviders } from '#lib/server/auth.js';
import { safeReturnTo } from '#lib/server/return-to.js';
import type { Actions, PageServerLoad } from './$types';

// Better Auth keeps the return address with the login attempt. This copy covers the case where
// that attempt is gone, for example after ten minutes on the provider's page.
const returnCookie = 'return_to';

const getEnv = ({ platform }: RequestEvent) =>
	platform?.env ?? error(503, 'Cloudflare bindings are missing.');

export const load: PageServerLoad = (event) => {
	const { cookies, locals, url } = event;
	const code = url.searchParams.get('error');
	const returnTo = safeReturnTo(
		url.searchParams.get('returnTo') ?? (code ? cookies.get(returnCookie) : null)
	);
	if (locals.user) redirect(303, returnTo);

	return {
		returnTo,
		providers: loginProviders(getEnv(event)),
		error:
			code === null
				? null
				: code === 'access_denied'
					? ('cancelled' as const)
					: code === 'account_not_linked'
						? ('other_method' as const)
						: ('failed' as const)
	};
};

export const actions: Actions = {
	default: async (event) => {
		const env = getEnv(event);
		const form = await event.request.formData();
		const provider = form.get('provider');
		if (provider !== 'google' && provider !== 'creasy') error(400, 'Unknown login method.');

		const returnTo = safeReturnTo(form.get('returnTo'));
		const absolute = (path: string) => new URL(path, env.BETTER_AUTH_URL).href;
		event.cookies.set(returnCookie, returnTo, { path: '/login', maxAge: 60 * 60 });

		let destination: string | undefined;
		try {
			const auth = createAuth(env, { event, creasy: provider === 'creasy' });
			const { url } = await auth.api.signInSocial({
				body: {
					provider,
					callbackURL: absolute(returnTo),
					errorCallbackURL: absolute(loginPath(returnTo))
				},
				headers: event.request.headers
			});
			destination = url;
		} catch (cause) {
			if (!isAPIError(cause)) throw cause;
			console.error(`Could not start ${provider} login: ${cause.message}`);
		}
		if (!destination) redirect(303, `${loginPath(returnTo)}&error=unavailable`);
		redirect(303, destination, { external: true });
	}
};
