import { browser } from '$app/env';
import { error, redirect } from '@sveltejs/kit';
import { photosPerPage, type PhotoFilter } from '#lib/album-photos.svelte.js';
import { createApi } from '#lib/api.js';
import { arrivals, arrive } from '#lib/arriving.svelte.js';
import { cardVersion } from '#lib/card-version.js';
import { readCookie } from '#lib/cookie.js';
import { photoLayoutCookie, readPhotoLayout } from '#lib/photo-layout.js';
import { photoSortCookie, readPhotoSort } from '#lib/photo-sort.js';
import { previewSide } from '#lib/picture-sizes.js';
import { leaveIfSuspended } from '#lib/suspended.js';
import type { PageLoad } from './$types';

/** The size of the copy for full screen, which is never larger than the original. */
function previewSize(width: number, height: number) {
	const scale = Math.min(1, previewSide / Math.max(width, height));
	return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export const load: PageLoad = async ({ depends, fetch, params, parent, url }) => {
	depends(arrivals);
	const { user, photoSort, photoLayout } = await parent();
	leaveIfSuspended(user);
	const sort = browser ? readPhotoSort(readCookie(photoSortCookie)) : photoSort;
	const layout = browser ? readPhotoLayout(readCookie(photoLayoutCookie)) : photoLayout;

	const search = new URLSearchParams(url.searchParams);
	const read = (name: string) => search.get(name)?.slice(0, 100) || undefined;
	const favorites = search.has('favorites');
	const section = favorites ? undefined : read('section');
	const photo = read('photo');
	const filter: PhotoFilter = { sort, ...(favorites ? { favorites } : { section }) };
	/** Without a login there are no favorites. The page then says so in place of the photos. */
	const locked = favorites && !user;
	const nothing = { photos: [], page: 1, total: 0 };
	const asked = { section: section ?? '', favorites, sort };

	const api = createApi(url.origin, fetch).v1.albums({ album: params.album });
	const list = (query: { photo?: string }) =>
		api.photos.get({ query: { ...filter, limit: photosPerPage, ...query } });

	// With the person, because nobody may see the favorites of who was logged in before.
	const key = `/album/${params.album}?${new URLSearchParams({
		sort,
		section: section ?? '',
		favorites: favorites ? '1' : '',
		photo: photo ?? '',
		user: user?.id ?? ''
	})}`;
	const content = await arrive(key, async () => {
		const [album, first, opened] = await Promise.all([
			api.get(),
			locked ? { data: nothing, error: null } : list({}),
			photo && !locked ? list({ photo }) : undefined
		]);
		// The same answer for a hidden album as for one that does not exist.
		if (album.error) {
			// Without a connection there is no answer at all, and the album may well exist.
			const missing = [404, 422].includes(Number(album.error.status));
			error(missing ? 404 : 500, 'The album could not be loaded.');
		}
		// The page was open while the login ended, or while the account was suspended.
		const status = Number(first.error?.status);
		if (status === 403) redirect(303, '/account');
		const loggedOut = status === 401;
		if (first.error && !loggedOut) error(500, 'The photos could not be loaded.');

		/** This album's address without the parts of the old one that lead nowhere. */
		const goTo = (without: string[]) => {
			const query = new URLSearchParams(search);
			for (const name of without) query.delete(name);
			const path = `/album/${encodeURIComponent(album.data.slug)}`;
			redirect(307, query.size ? `${path}?${query}` : path);
		};
		if (section && !album.data.sections.some(({ slug }) => slug === section)) goTo(['section']);
		if (opened?.error) goTo(['photo']);
		// An ID leads to the address people know.
		if (params.album !== album.data.slug) goTo([]);

		const place = opened?.data?.photos.findIndex(({ id }) => id === photo) ?? -1;
		const target = opened?.data?.photos[place];
		return {
			...asked,
			album: album.data,
			// Browsers have no `subtle` without HTTPS. Only other sites need this, from the server.
			cardVersion: globalThis.crypto.subtle ? await cardVersion(album.data) : '',
			/** The photo that the link leads to, for the preview of the link in other apps. */
			shared:
				target?.previewUrl && target.width && target.height
					? {
							id: target.id,
							picture: { url: target.previewUrl, ...previewSize(target.width, target.height) }
						}
					: null,
			locked: locked || loggedOut,
			first: first.data ?? nothing,
			opened:
				opened?.data && place >= 0
					? { page: opened.data, index: (opened.data.page - 1) * photosPerPage + place }
					: null
		};
	});
	return { asked, content, layout };
};
