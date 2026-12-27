import { error } from '@sveltejs/kit';
import { listForSitemap } from '#lib/server/albums.js';
import { createDb } from '#lib/server/db/index.js';
import { isSearchable } from '#lib/server/searchable.js';
import { sitemap } from '#lib/server/sitemap.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ platform, url }) => {
	const { env } = platform!;
	if (!isSearchable(env)) error(404);
	return new Response(sitemap(url.origin, await listForSitemap(createDb(env.DB))), {
		headers: {
			'content-type': 'application/xml; charset=utf-8',
			// Never from a cache, or an album would stay in it after it is hidden.
			'cache-control': 'no-cache'
		}
	});
};
