// Writes the logo files to svg/ and the comparison page to index.html.
// Run: node previews/logo/build.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { marks } from './marks.mjs';

const here = (path) => new URL(path, import.meta.url);
const word = JSON.parse(readFileSync(here('wordmark.json'), 'utf8'));

const LIGHT = '#18181b';
const DARK = '#fafafa';
const STOPS = [
	[0, '#FF6467'],
	[0.25, '#FDC700'],
	[0.5, '#05DF72'],
	[0.77, '#00D5BE'],
	[1, '#51A2FF']
];
const gradient = (id) =>
	`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="70" y1="230" x2="186" y2="26">${STOPS.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join('')}</linearGradient>`;

const WORD_SCALE = 1.7;
const LOCKUP_WIDTH = Math.ceil(256 + 40 + word.width * WORD_SCALE);
const wordmark = (ink) =>
	`<path transform="translate(296 187) scale(${WORD_SCALE})" d="${word.d}" fill="${ink}"/>`;

let count = 0;
function svg(name, { ink, mono = false, lockup = false, standalone = false, attrs = '' }) {
	const id = standalone ? 'front' : `front-${count++}`;
	const paint = standalone ? 'spectrum' : 'spectrum-page';
	const art = marks[name]({ ink, spectrum: mono ? ink : `url(#${paint})`, id, mono });
	const defs = standalone && !mono ? `<defs>${gradient(paint)}</defs>` : '';
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lockup ? LOCKUP_WIDTH : 256} 256" role="img" aria-label="CreasyPhoto" ${attrs}>${defs}${art}${lockup ? wordmark(ink) : ''}</svg>`;
}

mkdirSync(here('svg'), { recursive: true });
for (const name of Object.keys(marks)) {
	for (const [theme, ink] of [
		['light', LIGHT],
		['dark', DARK]
	]) {
		for (const lockup of [false, true]) {
			const file = `svg/${name}-${lockup ? 'full' : 'icon'}-${theme}.svg`;
			writeFileSync(here(file), svg(name, { ink, lockup, standalone: true }) + '\n');
		}
	}
	writeFileSync(
		here(`svg/${name}-icon-mono.svg`),
		svg(name, { ink: LIGHT, mono: true, standalone: true }) + '\n'
	);
}

const options = [
	{
		name: 'focus',
		title: 'แบบ 1 กรอบโฟกัส',
		idea: 'เอาวงเล็บ < > ของ Creasy มาหักเป็นมุมกรอบโฟกัสของกล้อง แล้วเก็บขีดสีรุ้งไว้เหมือนเดิม',
		good: 'ดูเป็นพี่น้องกับ Creasy ที่สุด และไม่ซ้ำกับไอคอนรูปทั่วไป',
		risk: 'คนที่ไม่รู้จัก Creasy อาจต้องมองสักครู่ถึงจะนึกถึงกล้อง'
	},
	{
		name: 'view',
		title: 'แบบ 2 รูปวิว',
		idea: 'กรอบรูปที่มีภูเขากับดวงอาทิตย์ ขีดสีรุ้งเป็นด้านที่โดนแดด',
		good: 'เห็นแล้วรู้ทันทีว่าเกี่ยวกับรูป',
		risk: 'คล้ายไอคอนรูปภาพที่แอปอื่นใช้กันเยอะ เลยจำยากกว่า'
	},
	{
		name: 'album',
		title: 'แบบ 3 รูปซ้อนกัน',
		idea: 'รูปสองใบวางซ้อนกัน ใบหลังเอียงเท่ากับขีดของ Creasy',
		good: 'สื่อถึงอัลบั้มที่มีหลายรูป และดูเป็นกันเองที่สุด',
		risk: 'รายละเอียดเยอะกว่าแบบอื่น พอย่อเล็กมากจะเริ่มดูแน่น'
	}
];

const header = (name, theme) => {
	const ink = theme === 'dark' ? DARK : LIGHT;
	return `<div class="site ${theme}"><div class="tab">${svg(name, { ink, attrs: 'width="16" height="16"' })}<span>CreasyPhoto</span></div><div class="bar">${svg(name, { ink, lockup: true, attrs: 'height="30"' })}<span class="login">เข้าสู่ระบบ</span></div></div>`;
};
const section = ({ name, title, idea, good, risk }, index) => `
<section>
	<div class="text">
		<h2>${title}${index === 0 ? ' <span class="pick">แนะนำ</span>' : ''}</h2>
		<p>${idea.replace('< >', '&lt; &gt;')}</p>
		<p><b>ข้อดี</b> ${good}</p>
		<p><b>ข้อควรรู้</b> ${risk}</p>
	</div>
	<div class="big">
		<div class="light">${svg(name, { ink: LIGHT })}</div>
		<div class="dark">${svg(name, { ink: DARK })}</div>
	</div>
	<div class="real">${header(name, 'light')}${header(name, 'dark')}</div>
	<div class="sizes light">
		${[64, 32, 16].map((size) => `<figure>${svg(name, { ink: LIGHT, attrs: `width="${size}" height="${size}"` })}<figcaption>${size} px</figcaption></figure>`).join('')}
		<figure>${svg(name, { ink: LIGHT, mono: true, attrs: 'width="64" height="64"' })}<figcaption>สีเดียว</figcaption></figure>
	</div>
</section>`;

const page = `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="utf-8">
<title>โลโก้ CreasyPhoto 3 แบบ</title>
<meta name="claude:search" content="Three logo options for the photo album site CreasyPhoto, in Thai. Each is shown large, in a site header, in a browser tab, at small sizes, in one colour, and on light and dark backgrounds, with its strength and its weak point.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;600;700&display=swap">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#18181b);--ink:light-dark(#18181b,#fafafa);--soft:light-dark(#52525b,#b4b4bd);--line:light-dark(#e4e4e7,#3f3f46)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 'IBM Plex Sans Thai',sans-serif;overflow-x:clip}
main{max-width:1080px;margin:auto;padding:clamp(28px,5vw,56px) max(16px,4vw)}
h1{font-size:clamp(30px,5vw,44px);line-height:1.25;margin:0 0 8px}
h2{font-size:26px;line-height:1.3;margin:0 0 8px}
p{margin:0 0 6px;max-width:62ch;color:var(--soft)}b{color:var(--ink);font-weight:600}
section{display:grid;gap:16px;padding-top:40px;margin-top:40px;border-top:1px solid var(--line)}
.pick{display:inline-block;vertical-align:middle;font-size:14px;padding:1px 12px;border-radius:99px;background:var(--ink);color:var(--bg)}
.light{background:#fff;color:#18181b}.dark{background:#09090b;color:#fafafa}
.big,.real{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.big>div,.site,.sizes{border:1px solid var(--line);border-radius:18px;overflow:hidden}
.big>div{display:grid;place-items:center;padding:clamp(24px,6vw,64px)}
.big svg{width:min(100%,220px);display:block}
.tab{display:inline-flex;align-items:center;gap:8px;font-size:13px;padding:8px 14px;margin:8px 0 0 10px;border-radius:10px 10px 0 0}
.site.light{background:#e4e4e7}.site.dark{background:#3f3f46}
.light .tab,.light .bar{background:#fff}.dark .tab,.dark .bar{background:#09090b}
.bar{display:flex;align-items:center;justify-content:space-between;gap:12px;height:64px;padding:0 16px}
.bar svg{flex:0 1 auto;max-width:70%}
.login{flex:none;font-size:14px;font-weight:600;padding:5px 14px;border-radius:99px;background:oklch(.841 .238 128.85);color:oklch(.405 .101 131.063)}
.sizes{display:flex;flex-wrap:wrap;align-items:end;gap:20px clamp(16px,4vw,40px);padding:20px 24px}
figure{margin:0;display:grid;justify-items:center;gap:8px}figcaption{font-size:13px;color:#52525b}
@media(max-width:640px){.real{grid-template-columns:minmax(0,1fr)}}
</style>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${gradient('spectrum-page')}</defs></svg>
<main>
<h1>โลโก้ CreasyPhoto 3 แบบ</h1>
<p>ทุกแบบใช้ขีดสีรุ้งจากโลโก้ &lt;/&gt; ของ Creasy ให้ดูเป็นเว็บในกลุ่มเดียวกัน แถบเว็บด้านล่างของแต่ละแบบเป็นภาพจำลอง</p>
${options.map(section).join('\n')}
</main>
</body>
</html>
`;
writeFileSync(here('index.html'), page);
