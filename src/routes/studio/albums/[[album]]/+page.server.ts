import { error, redirect } from '@sveltejs/kit';
import { createApi } from '#lib/api.js';
import { can } from '#lib/server/access.js';
import { hasAlbumLimit, readAlbumLimit } from '#lib/server/album-limit.js';
import { loginProviders } from '#lib/server/auth.js';
import { createDb } from '#lib/server/db/index.js';
import { withEnv } from '#lib/server/env.js';
import { connectProblems } from '#lib/server/storage/connect-creasy-file.js';
import { ownCreasyFile } from '#lib/server/storage/own.js';
import { studioPerson } from '#lib/server/studio-access.js';
import { photoSortCookie, readPhotoSort } from '#lib/photo-sort.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({
	cookies,
	depends,
	fetch,
	locals,
	params,
	platform,
	url
}) => {
	depends('studio:photos');
	const person = await studioPerson(locals, platform);
	if (!person || !params.album) return { photos: null, choices: null };
	// Not an album yet. People choose where its photos will be, and only then it is made.
	if (params.album === 'new') {
		if (!can(person, 'albums:create')) error(404);
		const { env, ctx } = platform!;
		const { id } = person;
		const albums = hasAlbumLimit(person) && (await readAlbumLimit(createDb(env.DB), id));
		const hasCreasy = loginProviders(env).creasy;
		const connection =
			hasCreasy &&
			(await withEnv(
				env,
				() => ownCreasyFile(createDb(env.DB), id),
				person,
				(work) => ctx.waitUntil(work)
			));
		const asked = url.searchParams.get('problem');
		const choices = {
			/** For someone who has as many albums as they may have. */
			full: albums && albums.made >= albums.limit ? albums : null,
			/** Null when it is not connected, and false when this server cannot connect it. */
			creasyFile: connection,
			chosen: hasCreasy && url.searchParams.get('storage') === 'creasy-file',
			problem: connectProblems.find((name) => name === asked) ?? null
		};
		return { photos: null, choices };
	}

	const section = url.searchParams.get('section')?.slice(0, 200) || undefined;
	const unsorted = url.searchParams.has('unsorted') || undefined;
	const sort = readPhotoSort(cookies.get(photoSortCookie));
	const filter = section ? { section } : { unsorted };
	// A section that is not saved yet. Only the browser knows what is in it.
	if (section?.startsWith('~'))
		return {
			photos: { filter, sort, first: { photos: [], next: null, total: 0 } },
			choices: null
		};
	const { data, error: problem } = await createApi(url.origin, fetch)
		.internal.albums({ album: params.album })
		.photos.get({ query: { ...filter, sort, limit: 120 } });
	// The section may have been deleted. The rest of the page says if the album is gone.
	if (problem?.status === 404 && section) redirect(307, url.pathname);
	if (!data) error(problem?.status === 404 ? 404 : 500);
	return { photos: { filter, sort, first: data }, choices: null };
};
