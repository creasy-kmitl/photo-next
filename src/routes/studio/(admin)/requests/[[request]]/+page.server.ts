import { error, redirect } from '@sveltejs/kit';
import { createApi } from '#lib/api.js';
import { requestFilters } from '#lib/server/creator-requests.js';
import { pageNumber } from '#lib/server/people-page.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ fetch, params, parent, url }) => {
	await parent();
	const wanted = url.searchParams.get('show');
	const filter = requestFilters.find((one) => one === wanted) ?? 'open';
	const page = pageNumber(url);
	const { data } = await createApi(url.origin, fetch).internal['creator-requests'].get({
		query: { filter, page }
	});
	if (!data) error(500);
	// Someone answered it, so it is in another list now.
	const here =
		params.request === undefined || data.requests.some(({ id }) => id === params.request);
	if (!here || (page > 1 && !data.requests.length)) {
		const search = new URLSearchParams(filter === 'open' ? {} : { show: filter });
		if (page > 1 && data.requests.length) search.set('page', String(page));
		redirect(303, `/studio/requests${search.size ? `?${search}` : ''}`);
	}
	return { list: data, filter, page };
};
