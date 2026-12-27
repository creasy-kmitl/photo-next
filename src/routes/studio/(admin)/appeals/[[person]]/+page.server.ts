import { loadPeople } from '#lib/server/people-page.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	await event.parent();
	return loadPeople(event, event.params.person, true);
};
