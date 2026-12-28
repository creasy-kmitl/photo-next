import { eq } from 'drizzle-orm';
import { createDb } from './db';
import { file } from './db/schema';
import { openPublicFile, publicKey } from './public-files';

type Env = Pick<App.Platform['env'], 'DB' | 'FILES' | 'CREASY_FILE_URL'>;

/** The end of its address at Creasy File is in the name. */
const oldPicture = /^photo\/old-([a-z0-9]+)\.webp$/;

/**
 * Small copies of the photos from the old site come from Creasy File, the first time that someone
 * opens one. From then on they are in R2 like all the others. Undefined for any other picture.
 */
export async function fetchOldPicture(env: Env, path: string) {
	const [, ending] = oldPicture.exec(path) ?? [];
	if (!ending) return;
	// Only what was imported, so that nobody can fill our storage with other files.
	const [known] = await createDb(env.DB)
		.select({ size: file.size, mimeType: file.mimeType })
		.from(file)
		.where(eq(file.key, publicKey(path)));
	if (!known) return;
	const answer = await fetch(new URL(`/f/${ending}`, env.CREASY_FILE_URL)).catch(
		(error: unknown) => void console.error(`Creasy File cannot be reached for ${path}`, error)
	);
	if (!answer?.ok) return;
	const bytes = await answer.arrayBuffer();
	if (bytes.byteLength !== known.size) return;
	await env.FILES.put(publicKey(path), bytes, { httpMetadata: { contentType: known.mimeType } });
	return openPublicFile(env.FILES, path);
}
