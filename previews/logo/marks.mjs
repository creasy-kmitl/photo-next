// Each mark is drawn on a 256 x 256 canvas. `ink` is the plain colour and
// `spectrum` is the paint for the rainbow part.
const RAD = Math.PI / 180;
const n = (v) => +v.toFixed(2);

/** A bar centred on (cx, cy), `deg` above horizontal, as in the Creasy slash. */
export function bar(cx, cy, length, width, deg) {
	const [c, s] = [Math.cos(deg * RAD), Math.sin(deg * RAD)];
	const at = (l, w) => `${n(cx + l * c + w * s)} ${n(cy - l * s + w * c)}`;
	const [l, w] = [length / 2, width / 2];
	return `M${at(-l, -w)}L${at(l, -w)}L${at(l, w)}L${at(-l, w)}Z`;
}

const p = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;

/** Rainbow direction for the outline marks, so the short line still shows every colour. */
export const OUTLINE_GRADIENT = { x1: 186, y1: 206, x2: 128, y2: 22 };

const line = (d, stroke, width) =>
	`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** The print behind: an open outline that stops short of the front print. */
function printBehind(end, height, width, tail, radius) {
	const [sin, cos] = [Math.sin(15 * RAD), Math.cos(15 * RAD)];
	const move = ([x, y], up, right) => [x + up * sin + right * cos, y - up * cos + right * sin];
	const at = (up, right) => move(end, up, right).map(n).join(' ');
	const arc = `A${radius} ${radius} 0 0 0 `;
	return `M${at(0, 0)}L${at(height - radius, 0)}${arc}${at(height, -radius)}L${at(height, radius - width)}${arc}${at(height - radius, -width)}L${at(height - tail, -width)}`;
}
const FRONT =
	'M46 84H134A16 16 0 0 1 150 100V216A16 16 0 0 1 134 232H46A16 16 0 0 1 30 216V100A16 16 0 0 1 46 84Z';
const BEHIND = printBehind([183, 190], 142, 118, 28, 16);

export const marks = {
	// The Creasy "<" and ">" turned into the corners of a viewfinder.
	focus: ({ ink, spectrum }) =>
		p('M24 24H104V58H58V120H24ZM232 232H152V198H198V136H232Z', ink) +
		p(bar(128, 128, 216, 34, 75), spectrum),
	// A picture of a mountain. The slash is its sunlit side.
	view: ({ ink, spectrum }) =>
		p(
			'M56 24H200A32 32 0 0 1 232 56V200A32 32 0 0 1 200 232H56A32 32 0 0 1 24 200V56A32 32 0 0 1 56 24ZM58 50A8 8 0 0 0 50 58V206H198A8 8 0 0 0 206 198V58A8 8 0 0 0 198 50Z',
			ink,
			' fill-rule="evenodd"'
		) +
		p('M144 103L208 182.6V208H97Z', ink) +
		p('M104 90H140L86 206H50Z', spectrum) +
		`<circle cx="176" cy="88" r="15" fill="${ink}"/>`,
	// Two prints. The one behind leans by the same 15 degrees as the slash.
	album: ({ ink, spectrum, id, mono }) =>
		`<g transform="translate(10 3)"><clipPath id="${id}"><path d="M0 0H256V256H166V84A18 18 0 0 0 148 66H0Z"/></clipPath>` +
		`<g clip-path="url(#${id})">${p('M40 34H144A12 12 0 0 1 156 46V240H28V46A12 12 0 0 1 40 34Z', spectrum, ' transform="rotate(15 156 240)"')}</g>` +
		p(
			'M40 76H144A12 12 0 0 1 156 88V228A12 12 0 0 1 144 240H40A12 12 0 0 1 28 228V88A12 12 0 0 1 40 76ZM50 98V186H134V98Z',
			ink,
			' fill-rule="evenodd"'
		) +
		(mono ? '' : p('M50 98H134V186H50Z', spectrum)) +
		'</g>',
	// The stacked prints as lines only.
	outline: ({ ink, spectrum }) =>
		line(BEHIND, spectrum, 20) + line(FRONT, ink, 20) + line('M34 180H146', ink, 20),
	outlineView: ({ ink, spectrum }) =>
		line(BEHIND, spectrum, 18) +
		line(FRONT, ink, 18) +
		line('M34 212L78 156L104 188L118 172L146 204', ink, 18),
	// For 24 px and below: thicker lines and no inner line.
	outlineSmall: ({ ink, spectrum }) => line(BEHIND, spectrum, 25) + line(FRONT, ink, 25)
};
