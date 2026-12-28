// Runs in the browser of whoever uploads. Loaded only then, because it brings the reader of camera data.
import { blurSide, toBlur } from './blur';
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

/** Halved again and again, because one large step would only look at some of the pixels. */
function blurOf(canvas: HTMLCanvasElement) {
	let small = canvas;
	const side = () => Math.max(small.width, small.height);
	while (side() > blurSide) small = draw(small, Math.max(blurSide, Math.ceil(side() / 2)));
	return toBlur(small.getContext('2d')!.getImageData(0, 0, small.width, small.height));
}

/** A smaller picture for an album's cover or logo. A PNG keeps its see-through parts. */
export async function smallPicture(file: Blob, side: number, type: 'image/jpeg' | 'image/png') {
	const { picture, close } = await openPicture(file);
	try {
		const small = draw(picture, side, type === 'image/jpeg' ? 'white' : undefined);
		return { file: await save(small, type, 0.85), blur: blurOf(small) };
	} finally {
		close();
	}
}

export type SmallCopies = {
	thumb: Blob;
	preview: Blob;
	blur: string;
	width: number;
	height: number;
};

/** The small copies of a photo, both JPEG, because Safari cannot make WebP. */
export async function smallCopies(file: Blob): Promise<SmallCopies> {
	const { picture, close } = await openPicture(file);
	try {
		const { width, height } = picture;
		// The thumb is made from the preview: two smaller steps look better than one, and are faster.
		const preview = draw(picture, previewSide, 'white');
		const thumb = draw(preview, thumbSide);
		return {
			preview: await save(preview, 'image/jpeg', 0.85),
			thumb: await save(thumb, 'image/jpeg', 0.8),
			blur: blurOf(thumb),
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
