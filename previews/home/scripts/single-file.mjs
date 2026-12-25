// Packs the built preview into one file, dist/single/index.html, to publish or send.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
const read = (path, encoding = 'utf8') => readFileSync(new URL(path, dist), encoding);
const photos = Object.fromEntries(
	readdirSync(new URL('photos/', dist)).map((name) => [
		`./photos/${name}`,
		`data:image/webp;base64,${read(`photos/${name}`, 'base64')}`
	])
);

let html = read('index.html');
const js = read(html.match(/src="\.\/(assets\/[^"]+\.js)"/)[1]);
const css = read(html.match(/href="\.\/(assets\/[^"]+\.css)"/)[1])
	// Keep only the scripts this page uses, in woff2.
	.replace(/@font-face\s*{[^}]*}/g, (face) =>
		/(thai-thai|looped-thai|thai-latin|looped-latin)-\d/.test(face) ? face : ''
	)
	.replace(/,\s*url\([^)]*\.woff\)\s*format\(["']?woff["']?\)/g, '')
	.replace(
		/url\(["']?\.?\/?([^)"']+\.woff2)["']?\)/g,
		(_, name) => `url(data:font/woff2;base64,${read(`assets/${name}`, 'base64')})`
	);
const source = '`./photos/${album.slug}-${shot}.webp`';
if (!js.includes(source)) throw new Error('The photo address changed: update this script.');

html = html
	.replace(/<script type="module"[^>]*><\/script>/, '')
	.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
	.replace(
		'</body>',
		() =>
			`<script>window.samplePhotos=${JSON.stringify(photos)}</script><script type="module">${js
				.replace(source, () => `window.samplePhotos[${source}]`)
				.replaceAll('</script', '<\\/script')
				// Publishing refuses this character, which a library uses in a string.
				.replaceAll('"\uFFFD"', 'String.fromCharCode(0xfffd)')}</script></body>`
	);
mkdirSync(new URL('single/', dist), { recursive: true });
writeFileSync(new URL('single/index.html', dist), html);
