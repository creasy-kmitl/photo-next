import { dev } from '$app/env';
import { app } from '#lib/server/api/index.js';
import { withEnv } from '#lib/server/env.js';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// The docs hold every route of `app`, plus the docs page.
const api = dev ? (await import('#lib/server/api/docs.js')).docs : app;

export const fallback: RequestHandler = ({ request, platform, locals }) => {
	if (!platform) error(503, 'Cloudflare bindings are missing. Start the app with `bun run dev`.');
	return withEnv(
		platform.env,
		() => api.handle(request),
		locals.user,
		(work) => platform.ctx.waitUntil(work)
	);
};
