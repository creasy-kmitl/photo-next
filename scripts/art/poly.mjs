// @ts-nocheck
// Small low-poly mesher: outline + colour in, shaded triangles out.
let seed = 7;
export const reseed = (n) => (seed = n);
const rnd = () => {
	seed = (seed * 1664525 + 1013904223) % 4294967296;
	return seed / 4294967296;
};
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
export function hex([L, C, H]) {
	const a = C * Math.cos((H * Math.PI) / 180),
		b = C * Math.sin((H * Math.PI) / 180);
	const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
		m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
		s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
	return (
		'#' +
		[
			4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
			-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
			-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
		]
			.map((v) => {
				v = cl(v, 0, 1);
				v = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
				return Math.round(v * 255)
					.toString(16)
					.padStart(2, '0');
			})
			.join('')
	);
}
const inside = (x, y, p) => {
	let c = false;
	for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
		const [a, b] = p[i],
			[d, e] = p[j];
		if (b > y !== e > y && x < ((d - a) * (y - b)) / (e - b) + a) c = !c;
	}
	return c;
};
const edgeDist = (x, y, p) => {
	let m = 1e9;
	for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
		const [a, b] = p[j],
			[c, d] = p[i];
		const t = cl(
			((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1),
			0,
			1
		);
		m = Math.min(m, Math.hypot(x - a - t * (c - a), y - b - t * (d - b)));
	}
	return m;
};
function delaunay(pts) {
	const n = pts.length,
		all = [...pts, [-1e5, -1e5], [1e5, -1e5], [0, 1e5]];
	const circ = (i, j, k) => {
		const [ax, ay] = all[i],
			[bx, by] = all[j],
			[cx, cy] = all[k];
		const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
		if (Math.abs(d) < 1e-9) return null;
		const A = ax * ax + ay * ay,
			B = bx * bx + by * by,
			C = cx * cx + cy * cy;
		const x = (A * (by - cy) + B * (cy - ay) + C * (ay - by)) / d,
			y = (A * (cx - bx) + B * (ax - cx) + C * (bx - ax)) / d;
		return { v: [i, j, k], x, y, r: (ax - x) ** 2 + (ay - y) ** 2 };
	};
	let T = [circ(n, n + 1, n + 2)];
	for (let i = 0; i < n; i++) {
		const [x, y] = all[i],
			E = new Map(),
			keep = [];
		for (const t of T) {
			if ((t.x - x) ** 2 + (t.y - y) ** 2 < t.r) {
				const [a, b, c] = t.v;
				for (const [p, q] of [
					[a, b],
					[b, c],
					[c, a]
				]) {
					const k = p < q ? p + '_' + q : q + '_' + p;
					E.set(k, E.has(k) ? null : [p, q]);
				}
			} else keep.push(t);
		}
		for (const e of E.values())
			if (e) {
				const t = circ(e[0], e[1], i);
				if (t) keep.push(t);
			}
		T = keep;
	}
	return T.map((t) => t.v).filter((v) => v.every((i) => i < n));
}
const f = (v) => +v.toFixed(1);
const d = (p) => 'M' + p.map((q) => f(q[0]) + ' ' + f(q[1])).join('L') + 'Z';
const LIGHT = [-0.46, -0.66, 0.6];
/** Faceted shape. o.s = facet size, o.z = roundness, o.k = contrast. colour may be (x,y)=>lch */
export function P(pts, col, o = {}) {
	const xs = pts.map((p) => p[0]),
		ys = pts.map((p) => p[1]);
	const x0 = Math.min(...xs),
		x1 = Math.max(...xs),
		y0 = Math.min(...ys),
		y1 = Math.max(...ys);
	const s = o.s ?? Math.max(9, Math.min(x1 - x0, y1 - y0) / 2.6),
		z = o.z ?? 0.75,
		k = o.k ?? 0.2,
		j = o.j ?? 0.022;
	const V = [];
	pts.forEach((p, i) => {
		const q = pts[(i + 1) % pts.length],
			n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / (s * 1.25)));
		for (let t = 0; t < n; t++)
			V.push([p[0] + ((q[0] - p[0]) * t) / n, p[1] + ((q[1] - p[1]) * t) / n, 0]);
	});
	let row = 0,
		dm = 1;
	const I = [];
	for (let y = y0 + s * 0.5; y < y1; y += s * 0.87, row++)
		for (let x = x0 + (row % 2 ? s * 0.5 : s); x < x1; x += s) {
			const X = x + (rnd() - 0.5) * s * 0.55,
				Y = y + (rnd() - 0.5) * s * 0.55;
			if (inside(X, Y, pts)) {
				const e = edgeDist(X, Y, pts);
				if (e > s * 0.34) {
					I.push([X, Y, e]);
					dm = Math.max(dm, e);
				}
			}
		}
	I.forEach((p) => {
		const u = 1 - p[2] / dm;
		p[2] = z * dm * Math.sqrt(1 - u * u);
	});
	const A = [...V, ...I],
		G = new Map();
	// near-collinear outline points confuse the triangulation, so nudge them only for the maths
	const N = A.map(([x, y]) => [x + (rnd() - 0.5) * 0.02, y + (rnd() - 0.5) * 0.02]);
	for (const t of delaunay(N)) {
		const [a, b, c] = t.map((i) => A[i]),
			mx = (a[0] + b[0] + c[0]) / 3,
			my = (a[1] + b[1] + c[1]) / 3;
		if (!inside(mx, my, pts)) continue;
		let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
			ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
			nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
		if (Math.abs(nz) < 0.5) continue;
		if (nz < 0) {
			nx = -nx;
			ny = -ny;
			nz = -nz;
		}
		const m = Math.hypot(nx, ny, nz),
			lit = (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) / m;
		const [L, C, H] = typeof col === 'function' ? col(mx, my) : col;
		let dl = (lit - 0.6) * k * (lit > 0.6 ? 0.8 : 1) + (rnd() - 0.5) * 2 * j;
		dl = Math.round(dl / 0.016) * 0.016;
		const c2 = hex([cl(L + dl, 0.05, 0.995), C * (1 - Math.max(0, dl) * 0.9), H - dl * 40]);
		G.set(c2, (G.get(c2) ?? '') + d([a, b, c]));
	}
	const base =
		typeof col === 'function'
			? ''
			: `<path d="${d(pts)}" fill="${hex([col[0] - 0.03, col[1], col[2]])}"/>`;
	return `<g stroke-width=".7" stroke-linejoin="round">${base}${[...G].map(([c, q]) => `<path fill="${c}" stroke="${c}" d="${q}"/>`).join('')}</g>`;
}
export const E = (x, y, rx, ry, n = 11, r = 0.2) =>
	Array.from({ length: n }, (_, i) => {
		const a = r + (i / n) * Math.PI * 2;
		return [x + rx * Math.cos(a), y + ry * Math.sin(a)];
	});
export const limb = (x, y, X, Y, w, W = w) => {
	const a = Math.atan2(Y - y, X - x),
		p = [];
	for (const t of [0.5, 0.83, 1.17, 1.5])
		p.push([x + w * Math.cos(a + t * Math.PI), y + w * Math.sin(a + t * Math.PI)]);
	for (const t of [-0.5, -0.17, 0.17, 0.5])
		p.push([X + W * Math.cos(a + t * Math.PI), Y + W * Math.sin(a + t * Math.PI)]);
	return p;
};
export const F = (pts, col, op) =>
	`<path d="${d(pts)}" fill="${Array.isArray(col) ? hex(col) : col}"${op ? ` opacity="${op}"` : ''}/>`;
export const S = (path, col, w, x = '') =>
	`<path d="${path}" fill="none" stroke="${Array.isArray(col) ? hex(col) : col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
export const R = (x, y, w, h) => [
	[x, y],
	[x + w, y],
	[x + w, y + h],
	[x, y + h]
];
export const RR = (x, y, w, h, c) => [
	[x + c, y],
	[x + w - c, y],
	[x + w, y + c],
	[x + w, y + h - c],
	[x + w - c, y + h],
	[x + c, y + h],
	[x, y + h - c],
	[x, y + c]
];
export const T = (x, y, s, body, r = 0, cls = '') =>
	`<g transform="translate(${x} ${y})${r ? ` rotate(${r})` : ''}${s !== 1 ? ` scale(${s})` : ''}">${cls ? `<g class="${cls}">${body}</g>` : body}</g>`;
export const rand = rnd;
