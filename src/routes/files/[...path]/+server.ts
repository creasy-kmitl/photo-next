import { error } from '@sveltejs/kit';
import { openPublicFile } from '#lib/server/public-files.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, platform }) =>
	(await openPublicFile(platform!.env.FILES, params.path)) ?? error(404);
