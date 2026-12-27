import { error, redirect } from '@sveltejs/kit';
import { photosPerPage, type PhotoFilter } from '#lib/album-photos.svelte.js';
import { createApi } from '#lib/api.js';
import { cardVersion } from '#lib/server/link-card/card-version.js';
import { canSeeHidden } from '#lib/server/access.js';
import { photoLayoutCookie, readPhotoLayout } from '#lib/photo-layout.js';
import { photoSortCookie, readPhotoSort } from '#lib/photo-sort.js';
import { previewSide } from '#lib/picture-sizes.js';
import type { PageServerLoad } from './$types';

/** The size of the copy for full screen, which is never larger than the original. */
function previewSize(width: number, height: number) {
	const scale = Math.min(1, previewSide / Math.max(width, height));
	return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export const load: PageServerLoad = async ({ cookies, fetch, locals, params, url }) => {
	const read = (name: string) => url.searchParams.get(name)?.slice(0, 100) || undefined;
	const favorites = url.searchParams.has('favorites');
	const sort = readPhotoSort(cookies.get(photoSortCookie));
	const filter: PhotoFilter = {
		sort,
		...(favorites ? { favorites } : { section: read('section') })
	};
	const { section } = filter;
	const photo = read('photo');
	/** Why this person has no favorites to show. The page then says so in place of the photos. */
	const locked =
		!favorites || (locals.user && !locals.user.suspendedAt)
			? undefined
			: locals.user
				? 'suspended'
				: 'login';
	const api = createApi(url.origin, fetch).v1.albums({ album: params.album });
	const list = (query: { photo?: string }) =>
		api.photos.get({ query: { ...filter, limit: photosPerPage, ...query } });

	const [album, first, opened] = await Promise.all([
		api.get(),
		locked ? { data: { photos: [], page: 1, total: 0 }, error: null } : list({}),
		photo && !locked ? list({ photo }) : undefined
	]);
	// The same answer for a hidden album as for one that does not exist.
	if (album.error) error(album.error.status === 500 ? 500 : 404, 'There is no such album.');
	if (first.error) error(500, 'The photos could not be loaded.');

	/** This album's address without the parts of the old one that lead nowhere. */
	const goTo = (without: string[]) => {
		const query = new URLSearchParams(url.searchParams);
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
		album: album.data,
		cardVersion: await cardVersion(album.data),
		/** The photo that the link leads to, for the preview of the link in other apps. */
		shared:
			target?.previewUrl && target.width && target.height
				? {
						id: target.id,
						picture: { url: target.previewUrl, ...previewSize(target.width, target.height) }
					}
				: null,
		section: section ?? '',
		favorites,
		locked,
		/** Opens in the studio. */
		studioId: canSeeHidden(locals.user) ? album.data.id : null,
		layout: readPhotoLayout(cookies.get(photoLayoutCookie)),
		sort,
		first: first.data,
		opened:
			opened?.data && place >= 0
				? { page: opened.data, index: (opened.data.page - 1) * photosPerPage + place }
				: null
	};
};
