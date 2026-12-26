// Runs in the browser of whoever uploads. Loaded only then, because it brings the reader of camera data.
import { photoFacts } from './photo-facts';
import { previewSide, thumbSide } from './picture-sizes';

type Picture = CanvasImageSource & { width: number; height: number };

/** The browser cannot open this file as a picture. */
export class Unopenable extends Error {
	override name = 'Unopenable';
}

const waitFor = async (image: HTMLImageElement) => {
	await image.decode();
	return image;
};

/** Opens a picture, turned the way it is shown. Call `close` when done, because it takes much memory. */
export async function openPicture(file: Blob): Promise<{ picture: Picture; close: () => void }> {
	try {
		const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
		return { picture, close: () => picture.close() };
	} catch {
		// Safari opens HEIC only this way.
		const image = new Image();
		image.src = URL.createObjectURL(file);
		const close = () => URL.revokeObjectURL(image.src);
		try {
			return { picture: await waitFor(image), close };
		} catch {
			close();
			throw new Unopenable();
		}
	}
}

/** The size of a picture once its longer side is at most `side`. Never larger than it was. */
export function fitted({ width, height }: { width: number; height: number }, side: number) {
	const scale = Math.min(1, side / Math.max(width, height));
	return {
		width: Math.max(1, Math.round(width * scale)),
		height: Math.max(1, Math.round(height * scale))
	};
}

function draw(picture: Picture, side: number, background?: string) {
	const canvas = document.createElement('canvas');
	Object.assign(canvas, fitted(picture, side));
	const context = canvas.getContext('2d');
	if (!context) throw new Unopenable();
	if (background) {
		context.fillStyle = background;
		context.fillRect(0, 0, canvas.width, canvas.height);
	}
	context.imageSmoothingQuality = 'high';
	context.drawImage(picture, 0, 0, canvas.width, canvas.height);
	return canvas;
}

async function save(canvas: HTMLCanvasElement, type: 'image/jpeg' | 'image/png', quality?: number) {
	const file = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
	if (!file) throw new Unopenable();
	return file;
}

/** A smaller picture for an album's cover or logo. A PNG keeps its see-through parts. */
export async function smallPicture(file: Blob, side: number, type: 'image/jpeg' | 'image/png') {
	const { picture, close } = await openPicture(file);
	try {
		return await save(draw(picture, side, type === 'image/jpeg' ? 'white' : undefined), type, 0.85);
	} finally {
		close();
	}
}

export type SmallCopies = { thumb: Blob; preview: Blob; width: number; height: number };

/** The small copies of a photo, both JPEG, because Safari cannot make WebP. */
export async function smallCopies(file: Blob): Promise<SmallCopies> {
	const { picture, close } = await openPicture(file);
	try {
		const { width, height } = picture;
		// The thumb is made from the preview: two smaller steps look better than one, and are faster.
		const preview = draw(picture, previewSide, 'white');
		return {
			preview: await save(preview, 'image/jpeg', 0.85),
			thumb: await save(draw(preview, thumbSide), 'image/jpeg', 0.8),
			width,
			height
		};
	} finally {
		close();
	}
}

const hex = (bytes: ArrayBuffer) =>
	[...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

/**
 * Everything the server needs to know about a photo. `copies` is missing when this browser cannot
 * open the file.
 */
export async function preparePhoto(file: File) {
	const bytes = await file.arrayBuffer();
	const [checksum, facts] = await Promise.all([
		crypto.subtle.digest('SHA-256', bytes).then(hex),
		photoFacts(bytes)
	]);
	const copies = await smallCopies(file).catch(() => undefined);
	return { checksum, facts, copies };
}

/** The size of the original that only the server could open: as in the file, turned like its copy. */
export function originalSize(
	{ width, height }: { width?: number; height?: number },
	copy: { width: number; height: number }
) {
	if (!width || !height) return { width: copy.width, height: copy.height };
	return width > height === copy.width > copy.height
		? { width, height }
		: { width: height, height: width };
}
