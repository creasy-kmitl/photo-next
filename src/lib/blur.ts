// A few pixels of a picture, in place of it until it is here, smoothed into a blur.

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

/**
 * Browsers draw straight lines between so few pixels, which shows them as a grid. This picture
 * around them blurs them too. It is drawn once, unlike a CSS filter on each of the photos.
 */
function smooth(url: string) {
	const start = url.indexOf(',') + 1;
	const header = Uint8Array.from(atob(url.slice(start, start + 36)), (c) => c.charCodeAt(0));
	const view = new DataView(header.buffer);
	const [width, height] = [view.getInt32(18, true), Math.abs(view.getInt32(22, true))];
	const svg =
		`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${width} ${height}'>` +
		`<filter id='b' color-interpolation-filters='sRGB'><feGaussianBlur stdDeviation='.8'/>` +
		// A blur gets thin at the edges. This makes it solid again, but not where there is nothing yet.
		`<feComponentTransfer><feFuncA type='linear' slope='100'/></feComponentTransfer></filter>` +
		`<image width='${width}' height='${height}' filter='url(#b)' href='${url}'/></svg>`;
	const escaped = svg.replace(/[<>#]/g, encodeURIComponent);
	return `data:image/svg+xml,${escaped}`;
}

/**
 * For the box of a picture that fills it, as `object-cover` does. The pixels are there twice: Safari
 * draws the smooth picture a moment later than the page, and shows the plain one until then.
 */
export const blurBehind = (url: string | null) =>
	url
		? `background: url("${smooth(url)}") center / cover, url("${url}") center / cover`
		: undefined;
