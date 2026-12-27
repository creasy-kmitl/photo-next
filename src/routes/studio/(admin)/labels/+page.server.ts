import { error } from '@sveltejs/kit';
import { createApi } from '#lib/api.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ depends, fetch, parent, url }) => {
	depends('studio:labels');
	await parent();
	const { data } = await createApi(url.origin, fetch).internal.labels.get();
	if (!data) error(500);
	return { labels: data };
};
