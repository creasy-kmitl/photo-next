import { app } from '#lib/server/api/index.js';
import { withEnv } from '#lib/server/env.js';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const fallback: RequestHandler = ({ request, platform }) => {
	if (!platform) error(503, 'Cloudflare bindings are missing. Start the app with `bun run dev`.');
	return withEnv(platform.env, () => app.handle(request));
};
