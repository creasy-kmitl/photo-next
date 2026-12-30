import { error, redirect } from '@sveltejs/kit';
import { getAlbum } from '#lib/server/album.js';
import { createDb } from '#lib/server/db/index.js';
import { withEnv } from '#lib/server/env.js';
import { drawAlbumCard } from '#lib/server/link-card/album-card.js';
import { cardVersion } from '#lib/card-version.js';
import type { RequestHandler } from './$types';

/** Cloudflare's own cache. There is none in `bun run dev`. */
const cache = (globalThis.caches as (CacheStorage & { default?: Cache }) | undefined)?.default;

/** The picture that other apps show with a link to an album. */
export const GET: RequestHandler = async ({ params, platform }) => {
	const { env, ctx } = platform!;
	// Never a hidden one, whoever asks, and the same answer as for an album that does not exist.
	const album = await withEnv(env, () => getAlbum(createDb(env.DB), params.album, false));
	if (!album) error(404);

	const headers = {
		// `private`: the cache in front of the site would go on showing it after the album is hidden.
		'cache-control': 'private, max-age=86400',
		'x-content-type-options': 'nosniff',
		...(album.listed ? {} : { 'x-robots-tag': 'noindex' })
	};
	// Kept under an address that nobody can ask this site for.
	const key = `https://album-card.invalid/${await cardVersion(album)}`;
	const kept = await cache?.match(key);
	if (kept)
		return new Response(kept.body, {
			headers: { ...headers, 'content-type': kept.headers.get('content-type')! }
		});

	const card = await withEnv(env, () => drawAlbumCard(album)).catch((problem: unknown) => {
		console.error(`The card of album ${album.id} was not drawn`, problem);
	});
	if (!card) {
		if (album.coverUrl) redirect(302, album.coverUrl);
		error(500);
	}
	const { bytes, type } = card;
	if (cache)
		ctx.waitUntil(
			cache.put(
				key,
				new Response(bytes, {
					headers: { 'content-type': type, 'cache-control': 'public, max-age=2592000' }
				})
			)
		);
	return new Response(bytes, { headers: { ...headers, 'content-type': type } });
};
