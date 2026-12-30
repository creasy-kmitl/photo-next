import { can } from '#lib/server/access.js';
import { countRequests } from '#lib/server/creator-requests.js';
import { createDb } from '#lib/server/db/index.js';
import { countAppeals } from '#lib/server/people.js';
import type { LayoutServerLoad } from './$types';

/** The menu of the studio has more than albums only for admins, and shows what waits for an answer. */
export const load: LayoutServerLoad = async ({ depends, locals: { user }, platform }) => {
	depends('studio:people');
	const manages = user && can(user, 'people:manage');
	if (!manages) return { waiting: null };
	const db = createDb(platform!.env.DB);
	const [requests, appeals] = await Promise.all([countRequests(db), countAppeals(db, user)]);
	return { waiting: { requests, appeals } };
};
