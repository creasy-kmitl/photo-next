// Draws src/lib/assets/link-card.jpg, which other apps show with a link to the site. Run it again
// after changing the logo or `crew()` in scripts/art.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

/** @param {string} path */
const file = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
/** @param {string} path @param {string} type */
const url = (path, type) => `data:${type};base64,${readFileSync(file(path)).toString('base64')}`;
/** @param {string} part */
const font = (part) =>
	`@font-face { font-family: Plex; font-weight: 600; src: url(${url(`node_modules/@fontsource/ibm-plex-sans-thai/files/ibm-plex-sans-thai-${part}-600-normal.woff2`, 'font/woff2')}); ${part === 'thai' ? 'unicode-range: U+0E00-0E7F;' : ''} }`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>
	${font('latin')} ${font('thai')}
	body { margin: 0; display: flex; height: 630px; background: #fff; color: #0a0a0a; font: 600 38px/1.5 Plex; }
	main { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 28px; padding-left: 64px; }
	main img { width: 440px; }
	p { margin: 0; }
	aside { width: 580px; background: url(${url('src/lib/assets/crew.svg', 'image/svg+xml')}) bottom / cover; }
</style>
<main><img src="${url('brand/logo-light.svg', 'image/svg+xml')}"><p>ภาพกิจกรรมคณะไอที<br>ลาดกระบัง</p></main><aside></aside>`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: file('src/lib/assets/link-card.jpg'), type: 'jpeg', quality: 88 });
await browser.close();
