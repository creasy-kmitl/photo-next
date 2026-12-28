// The blur of a picture on this computer. Uploads get theirs in the browser: `src/lib/prepare-photo.ts`.
import sharp from 'sharp';
import { blurSide, toBlur } from '../src/lib/blur';

export async function readBlur(path: string) {
	const { data, info } = await sharp(path)
		.resize(blurSide, blurSide, { fit: 'inside' })
		.flatten({ background: 'white' })
		.ensureAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true });
	return toBlur({ width: info.width, height: info.height, data });
}
