import { error } from '@sveltejs/kit';
import { can } from '#lib/server/access.js';
import { requireUser } from '#lib/server/require-user.js';
import type { LayoutServerLoad } from './$types';

/** For everyone below an admin there are no such pages. */
export const load: LayoutServerLoad = (event) => {
	// Reading the address makes this run again on every page.
	if (!can(requireUser(event), 'people:manage')) error(404);
};
