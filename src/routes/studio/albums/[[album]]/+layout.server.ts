import { error } from '@sveltejs/kit';
import { createApi } from '#lib/api.js';
import { studioPerson } from '#lib/server/studio-access.js';
import type { LayoutServerLoad } from './$types';

// Apart from the photos, so that a saved change does not load those again.
export const load: LayoutServerLoad = async ({ depends, fetch, locals, params, platform, url }) => {
	depends('studio:album');
	if (!(await studioPerson(locals, platform)) || !params.album || params.album === 'new')
		return { album: null, categories: [] };

	const api = createApi(url.origin, fetch).internal;
	const [album, categories] = await Promise.all([
		api.albums({ album: params.album }).get(),
		api.categories.get()
	]);
	if (album.error) error(album.error.status === 500 ? 500 : 404);
	if (categories.error) error(500);
	return { album: album.data, categories: categories.data.categories };
};
