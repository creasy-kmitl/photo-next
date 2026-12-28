import { error } from '@sveltejs/kit';
import { fetchOldPicture } from '#lib/server/old-pictures.js';
import { openPublicFile } from '#lib/server/public-files.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params: { path }, platform }) => {
	const { env } = platform!;
	return (
		(await openPublicFile(env.FILES, path)) ?? (await fetchOldPicture(env, path)) ?? error(404)
	);
};
