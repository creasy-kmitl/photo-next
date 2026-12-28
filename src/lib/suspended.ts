import { redirect } from '@sveltejs/kit';
import type { Me } from './me';

/** For a `load` that also runs in the browser. `hooks.server.ts` does this for the server. */
export function leaveIfSuspended(user: Me | null) {
	if (user?.suspended) redirect(303, '/account');
}
