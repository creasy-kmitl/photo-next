import { error, redirect } from '@sveltejs/kit';
import { albumAddress } from '#lib/album-address.js';
import { albumSorts } from '#lib/album-sort.js';
import { createApi } from '#lib/api.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ fetch, url }) => {
	const read = (name: string) => url.searchParams.get(name)?.trim().slice(0, 100) ?? '';
	const page = Number(read('page'));
	const filter = {
		q: read('q'),
		category: read('category'),
		sort: albumSorts.find((sort) => sort === read('sort')) ?? albumSorts[0],
		page: Number.isInteger(page) && page > 0 ? Math.min(page, 10_000) : 1
	};

	const { v1 } = createApi(url.origin, fetch);
	const [albums, categories] = await Promise.all([
		v1.albums.get({ query: filter }),
		v1.categories.get()
	]);
	if (albums.error || categories.error) error(500, 'The albums could not be loaded.');

	// An old link can point past the last page when albums were removed since.
	const { pages } = albums.data;
	if (pages && filter.page > pages) redirect(307, albumAddress({ ...filter, page: pages }));

	return {
		...filter,
		...albums.data,
		filtered: Boolean(filter.q || filter.category),
		categories: categories.data.categories
	};
};
