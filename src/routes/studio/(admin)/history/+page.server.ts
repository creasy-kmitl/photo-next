import { error } from '@sveltejs/kit';
import { createApi } from '#lib/api.js';
import { pageNumber } from '#lib/server/people-page.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ fetch, parent, url }) => {
	await parent();
	const page = pageNumber(url);
	const { data } = await createApi(url.origin, fetch).internal.people.history.get({
		query: { page }
	});
	if (!data) error(500);
	return { history: data, page };
};
