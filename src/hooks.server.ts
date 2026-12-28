import { dev } from '$app/env';
import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { sequence } from '@sveltejs/kit/hooks';
import { getTextDirection } from '#lib/paraglide/runtime.js';
import { paraglideMiddleware } from '#lib/paraglide/server.js';
import { getCopies } from '#lib/server/album.js';
import { createAuth } from '#lib/server/auth.js';
import { encodingFor } from '#lib/server/compress.js';
import { createDb } from '#lib/server/db/index.js';
import { oldLink, onSite, wantsPicture } from '#lib/server/old-links.js';
import { isSearchable } from '#lib/server/searchable.js';

/** Leads links to the old site, and to where this one was before, to their place here. */
const oldLinks: Handle = async ({ event, resolve }) => {
	const place = event.platform && oldLink(event.url);
	if (place === undefined) return resolve(event);
	if (!place) return new Response('Not found', { status: 404 });
	const { BETTER_AUTH_URL: site, DB } = event.platform.env;
	let address = onSite(site, place);
	if (place.picture && wantsPicture(event.request.headers)) {
		const url = (await getCopies(createDb(DB), place.picture.photo))?.[place.picture.copy];
		if (!url) return new Response('Not found', { status: 404 });
		address = new URL(url, site).href;
	}
	// Not 301, which browsers keep for good, for as long as the old site may have to come back.
	return new Response(null, { status: 302, headers: { location: address } });
};

const language: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ locale }) =>
		resolve(event, {
			// The API client needs it, also when the browser takes over what the server loaded.
			filterSerializedResponseHeaders: (name) => name === 'content-type',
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

/**
 * Without this, Cloudflare adds scripts of its own to every page: one that counts visitors and one
 * that looks for bots. The privacy policy says that the site does not follow people.
 */
const nothingAdded: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);
	if (!response.headers.get('content-type')?.startsWith('text/html')) return response;
	response.headers.set('cache-control', 'private, no-transform');
	// That also stops Cloudflare from compressing the page, so the Worker does it. It only needs the
	// header. The dev server is not a Worker and would send the page as it is, under a wrong header.
	const { request, platform } = event;
	// Cloudflare writes a header of its own over the one of the browser.
	const accepted = platform?.cf?.clientAcceptEncoding ?? request.headers.get('accept-encoding');
	const encoding = !dev && response.body && encodingFor(accepted);
	if (encoding) response.headers.set('content-encoding', encoding);
	return response;
};

/** Staging and the like stay out of search engines, whatever a page itself says. */
const outOfSearch: Handle = ({ event, resolve }) => {
	if (event.platform && !isSearchable(event.platform.env))
		event.setHeaders({ 'x-robots-tag': 'noindex' });
	return resolve(event);
};

export const handle = sequence(
	oldLinks,
	nothingAdded,
	outOfSearch,
	language,
	currentUser,
	suspended
);
