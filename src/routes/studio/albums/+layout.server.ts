import { error } from '@sveltejs/kit';
import { createApi } from '#lib/api.js';
import { can } from '#lib/server/access.js';
import { mayOpenStudio } from '#lib/server/studio-access.js';
import { panelsCookie, readPanels } from '#lib/studio-panels.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ cookies, depends, fetch, locals, url }) => {
	depends('studio:albums');
	const panels = readPanels(cookies.get(panelsCookie));
	const query = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const page = Math.min(Math.max(Math.trunc(Number(url.searchParams.get('page'))) || 1, 1), 10_000);
	if (!mayOpenStudio(locals.user)) return { list: null, query, page, panels, isAdmin: false };

	const { data } = await createApi(url.origin, fetch).internal.albums.get({
		query: { q: query || undefined, page }
	});
	if (!data) error(500);
	return { list: data, query, page, panels, isAdmin: can(locals.user, 'albums:write') };
};
