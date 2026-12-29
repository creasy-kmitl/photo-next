import { browser } from '$app/env';
import { createApi } from '#lib/api.js';
import { readCookie } from '#lib/cookie.js';
import { photoSortCookie, readPhotoSort } from '#lib/photo-sort.js';
import { leaveIfSuspended } from '#lib/suspended.js';
import type { PageLoad } from './$types';

/** What was found is only in the browser. This is for searching again. */
export const load: PageLoad = async ({ fetch, parent, url }) => {
	const { user, photoSort } = await parent();
	leaveIfSuspended(user);
	const { data } = await createApi(url.origin, fetch).internal['face-search'].get();
	return {
		faces: data ?? { total: 0, covers: [] },
		sort: browser ? readPhotoSort(readCookie(photoSortCookie)) : photoSort
	};
};
