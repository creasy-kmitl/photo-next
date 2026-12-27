// The only place that knows who converts pictures for us. To move to another service, change this file.
import { previewSide } from '../picture-sizes';
import { getEnv } from './env';

/** The types that some browsers cannot open. */
export const convertible = ['image/heic', 'image/heif'];

/** Why there is no JPEG: the free plan is used up, the file cannot be read, or something broke. */
export type ConvertProblem = 'limit' | 'unreadable' | 'failed';

export class ConvertError extends Error {
	override name = 'ConvertError';
	constructor(
		readonly problem: ConvertProblem,
		cause?: unknown
	) {
		super(`Not converted: ${problem}`, { cause });
	}
}

// From https://developers.cloudflare.com/images/reference/troubleshooting/
const problems: Record<number, ConvertProblem> = {
	9422: 'limit',
	9412: 'unreadable',
	9413: 'unreadable',
	9520: 'unreadable',
	9523: 'unreadable'
};

/**
 * A JPEG of any picture, turned the right way and as large as the preview, unless `size` says
 * otherwise. It never gets larger than the picture. Cloudflare Images counts one transformation for it.
 */
export async function toJpeg(
	picture: ReadableStream<Uint8Array>,
	size: { width: number; height?: number } = { width: previewSide, height: previewSide }
) {
	try {
		const result = await getEnv()
			.IMAGES.input(picture)
			.transform({ ...size, fit: 'scale-down' })
			.output({ format: 'image/jpeg', quality: 85 });
		return new Uint8Array(await result.response().arrayBuffer());
	} catch (error) {
		const code = error instanceof Error && 'code' in error ? Number(error.code) : 0;
		throw new ConvertError(problems[code] ?? 'failed', error);
	}
}
