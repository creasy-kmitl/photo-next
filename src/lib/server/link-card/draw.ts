// The only place that turns an SVG into a picture. It runs in the Worker, which has no browser and no
// fonts of its own.
import latin from '@fontsource/ibm-plex-sans-thai/files/ibm-plex-sans-thai-latin-600-normal.woff2?inline';
import latinExtra from '@fontsource/ibm-plex-sans-thai/files/ibm-plex-sans-thai-latin-ext-600-normal.woff2?inline';
import thai from '@fontsource/ibm-plex-sans-thai/files/ibm-plex-sans-thai-thai-600-normal.woff2?inline';

const bytesOf = (dataUrl: string) =>
	Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (char) => char.charCodeAt(0));

async function start() {
	const [{ initWasm, Resvg }, { default: wasm }] = await Promise.all([
		import('@resvg/resvg-wasm'),
		import('@resvg/resvg-wasm/index_bg.wasm')
	]);
	await initWasm(wasm);
	const font = {
		fontBuffers: [thai, latin, latinExtra].map(bytesOf),
		defaultFontFamily: 'IBM Plex Sans Thai'
	};
	return (svg: string) => new Resvg(svg, { font });
}

// Once, as the renderer refuses to start twice. After a failure the next request tries again.
let started: ReturnType<typeof start> | undefined;
const renderer = () =>
	(started ??= start().catch((error: unknown) => {
		started = undefined;
		throw error;
	}));

/** Characters that the font has. Anything else, such as an emoji, would show as an empty box. */
const withoutGlyph = /[^\u0020-\u007E\u00A0-\u024F\u0E01-\u0E3A\u0E3F-\u0E5B\u2010-\u2026\u20AC]/gu;
const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };

/** What people typed, without what cannot be drawn. */
export const drawable = (text: string) =>
	text.normalize('NFC').replace(/\s+/g, ' ').replace(withoutGlyph, '').replace(/ +/g, ' ').trim();

/** One line of text. `y` is its baseline. */
export const textLine = (text: string, x: number, y: number, size: number) => {
	const safe = text
		// The renderer draws the next letter on top of a whole ำ, but not when it is in two parts.
		.replace(/([\u0E48-\u0E4B]?)\u0E33/g, '\u0E4D$1\u0E32')
		.replace(/[&<>]/g, (char) => entities[char]);
	return `<text x="${x}" y="${y}" font-family="IBM Plex Sans Thai" font-weight="600" font-size="${size}" fill="#fff">${safe}</text>`;
};

/** Returns what tells how wide a line of text is. */
export async function textMeasure(size: number) {
	const open = await renderer();
	return (text: string) => {
		const svg = open(
			`<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1">${textLine(text, 0, 0, size)}</svg>`
		);
		const width = svg.getBBox()?.width ?? 0;
		svg.free();
		return width;
	};
}

/** A PNG of the SVG. `pictures` are the JPEG and PNG files in it, by the address it has for them. */
export async function drawPng(svg: string, pictures: Record<string, Uint8Array> = {}) {
	const open = await renderer();
	const image = open(svg);
	try {
		for (const [address, bytes] of Object.entries(pictures)) image.resolveImage(address, bytes);
		const rendered = image.render();
		const png = new Uint8Array(rendered.asPng());
		rendered.free();
		return png;
	} finally {
		image.free();
	}
}
