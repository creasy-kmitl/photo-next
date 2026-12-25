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
		'</g>'
};
