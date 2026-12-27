import { createApi } from '#lib/api.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ fetch, url }) => {
	const { data } = await createApi(url.origin, fetch).internal.health.get();
	return { health: data };
};
