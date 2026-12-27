import { redirect, type RequestEvent } from '@sveltejs/kit';
import { loginPath } from './return-to';

/** Returns the logged-in user, or sends the visitor to log in and then back to this page. */
export function requireUser({ locals, url }: Pick<RequestEvent, 'locals' | 'url'>) {
	if (!locals.user) redirect(303, loginPath(url.pathname + url.search));
	return locals.user;
}
