import { dev } from '$app/env';
import { app } from '#lib/server/api/index.js';
import { withEnv } from '#lib/server/env.js';
import { finishStorageConnection } from '#lib/server/storage/connect-page.js';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// The docs hold every route of `app`, plus the docs page.
const api = dev ? (await import('#lib/server/api/docs.js')).docs : app;

export const fallback: RequestHandler = async (event) => {
	const { request, platform, locals } = event;
	if (!platform) error(503, 'Cloudflare bindings are missing. Start the app with `bun run dev`.');
	await finishStorageConnection(event);
	return withEnv(
		platform.env,
		() => api.handle(request),
		locals.user,
		(work) => platform.ctx.waitUntil(work)
	);
};
