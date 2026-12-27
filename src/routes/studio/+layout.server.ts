import { can } from '#lib/server/access.js';
import { createDb } from '#lib/server/db/index.js';
import { countAppeals } from '#lib/server/people.js';
import type { LayoutServerLoad } from './$types';

/** The menu of the studio has more than albums only for admins, and shows how many appeals wait. */
export const load: LayoutServerLoad = async ({ depends, locals: { user }, platform }) => {
	depends('studio:people');
	const manages = user && can(user, 'people:manage');
	return { appeals: manages ? await countAppeals(createDb(platform!.env.DB), user) : null };
};
