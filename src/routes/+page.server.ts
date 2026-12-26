import { error, redirect } from '@sveltejs/kit';
import { albumAddress, readAlbumAddress } from '#lib/album-address.js';
import { createApi } from '#lib/api.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ fetch, url }) => {
	const filter = readAlbumAddress(url);
	const { v1 } = createApi(url.origin, fetch);
	const [albums, categories, years] = await Promise.all([
		v1.albums.get({ query: filter }),
		v1.categories.get(),
		v1['album-years'].get()
	]);
	if (albums.error || categories.error || years.error)
		error(500, 'The albums could not be loaded.');

	// An old link can point past the last page when albums were removed since.
	const { pages } = albums.data;
	if (pages && filter.page > pages) redirect(307, albumAddress({ ...filter, page: pages }));

	return {
		...filter,
		...albums.data,
		filtered: Boolean(filter.q || filter.category || filter.year),
		categories: categories.data.categories,
		years: years.data.years
	};
};
