import { error } from '@sveltejs/kit';
import { createApi } from '#lib/api.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ fetch, url }) => {
	const read = (name: string) => url.searchParams.get(name)?.trim().slice(0, 100) ?? '';
	const filter = { q: read('q'), category: read('category') };
	const filtered = Boolean(filter.q || filter.category);

	const { v1 } = createApi(url.origin, fetch);
	const [albums, categories] = await Promise.all([
		// Without a filter the first album is large and takes the space of four, so 13 fill the grid.
		v1.albums.get({ query: { ...filter, limit: filtered ? 12 : 13 } }),
		v1.categories.get()
	]);
	if (albums.error || categories.error) error(500, 'The albums could not be loaded.');

	return { ...filter, filtered, ...albums.data, categories: categories.data.categories };
};
