import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { sequence } from '@sveltejs/kit/hooks';
import { getTextDirection } from '#lib/paraglide/runtime.js';
import { paraglideMiddleware } from '#lib/paraglide/server.js';
import { createAuth } from '#lib/server/auth.js';
import { isSearchable } from '#lib/server/searchable.js';

const language: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ locale }) =>
		resolve(event, {
			transformPageChunk: ({ html }) =>
				html
					.replace('%paraglide.lang%', locale)
					.replace('%paraglide.dir%', getTextDirection(locale))
		})
	);

const currentUser: Handle = async ({ event, resolve }) => {
	event.locals.user = null;
	// Better Auth reads the session itself in its own routes.
	if (event.platform && !event.url.pathname.startsWith('/api/auth/')) {
		const auth = createAuth(event.platform.env, { event });
		const session = await auth.api.getSession({ headers: event.request.headers });
		event.locals.user = session?.user ?? null;
	}
	return resolve(event);
};

// The API checks this itself, with an answer that a program can read.
const openToSuspended = /^\/(account|login|privacy|terms|api|files)(\/|$)/;

/** A suspended person can only read why, and appeal. Logged out they see what everyone sees. */
const suspended: Handle = ({ event, resolve }) => {
	if (event.locals.user?.suspendedAt && !openToSuspended.test(event.url.pathname))
		redirect(303, '/account');
	return resolve(event);
};

/** Staging and the like stay out of search engines, whatever a page itself says. */
const outOfSearch: Handle = ({ event, resolve }) => {
	if (event.platform && !isSearchable(event.platform.env))
		event.setHeaders({ 'x-robots-tag': 'noindex' });
	return resolve(event);
};

export const handle = sequence(outOfSearch, language, currentUser, suspended);
