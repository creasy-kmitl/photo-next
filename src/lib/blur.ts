// A few pixels of a picture, in place of it until it is here. The browser smooths them into a blur.

/** The longer side, in pixels. */
export const blurSide = 10;

const headerSize = 54;
/** What `toBlur` makes. It ends up in pages, so the server takes nothing else. */
export const blurPattern = '^data:image/bmp;base64,Qk[A-Za-z0-9+/]{70,498}={0,2}$';

/**
 * The address of a very small picture, with the picture in it. It is a BMP, because every browser
 * then makes the same one, and PNG and JPEG have more around their pixels than they have pixels.
 */
export function toBlur({
	width,
	height,
	data
}: {
	width: number;
	height: number;
	/** Red, green, blue and alpha of each pixel, row by row from the top. */
	data: ArrayLike<number>;
}) {
	// Every row fills whole groups of four bytes.
	const row = Math.ceil((width * 3) / 4) * 4;
	const bytes = new Uint8Array(headerSize + row * height);
	const view = new DataView(bytes.buffer);
	bytes.set([0x42, 0x4d]);
	view.setUint32(2, bytes.length, true);
	view.setUint32(10, headerSize, true);
	view.setUint32(14, 40, true);
	view.setInt32(18, width, true);
	// Below zero: the first row is the one at the top.
	view.setInt32(22, -height, true);
	view.setUint16(26, 1, true);
	view.setUint16(28, 24, true);
	for (let y = 0; y < height; y++)
		for (let x = 0; x < width; x++) {
			const from = (y * width + x) * 4;
			bytes.set([data[from + 2], data[from + 1], data[from]], headerSize + y * row + x * 3);
		}
	return `data:image/bmp;base64,${btoa(String.fromCharCode(...bytes))}`;
}

/** For the box of a picture that fills it, as `object-cover` does. */
export const blurBehind = (url: string | null) =>
	url ? `background: url("${url}") center / cover` : undefined;
