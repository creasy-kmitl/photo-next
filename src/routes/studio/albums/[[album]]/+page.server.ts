import { error, redirect } from '@sveltejs/kit';
import { createApi } from '#lib/api.js';
import { mayOpenStudio } from '#lib/server/studio-access.js';
import { photoSortCookie, readPhotoSort } from '#lib/photo-sort.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies, depends, fetch, locals, params, url }) => {
	depends('studio:photos');
	if (!mayOpenStudio(locals.user) || !params.album) return { photos: null };

	const section = url.searchParams.get('section')?.slice(0, 200) || undefined;
	const unsorted = url.searchParams.has('unsorted') || undefined;
	const sort = readPhotoSort(cookies.get(photoSortCookie));
	const filter = section ? { section } : { unsorted };
	// A section that is not saved yet. Only the browser knows what is in it.
	if (section?.startsWith('~'))
		return { photos: { filter, sort, first: { photos: [], next: null, total: 0 } } };
	const { data, error: problem } = await createApi(url.origin, fetch)
		.internal.albums({ album: params.album })
		.photos.get({ query: { ...filter, sort, limit: 120 } });
	// The section may have been deleted. The rest of the page says if the album is gone.
	if (problem?.status === 404 && section) redirect(307, url.pathname);
	if (!data) error(problem?.status === 404 ? 404 : 500);
	return { photos: { filter, sort, first: data } };
};
