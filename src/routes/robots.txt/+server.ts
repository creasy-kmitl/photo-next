import { isSearchable } from '#lib/server/searchable.js';
import type { RequestHandler } from './$types';

// Elsewhere crawlers may read too: that is how they see the header in `hooks.server.ts` that keeps
// every page out of search. One that may not read a page can still list its address.
const everything = 'User-agent: *\nDisallow:\n';

export const GET: RequestHandler = ({ platform, url }) => {
	const rules = isSearchable(platform!.env)
		? [
				'User-agent: *',
				'Disallow: /api/',
				'Disallow: /studio',
				'Disallow: /account',
				'',
				`Sitemap: ${url.origin}/sitemap.xml`,
				''
			].join('\n')
		: everything;
	return new Response(rules, {
		headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-cache' }
	});
};
