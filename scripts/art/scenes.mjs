// @ts-nocheck
// The pictures on the site. Name the characters by what they do, never by a person's name.
import { P, E, F, S, R, RR, T, reseed } from './poly.mjs';
import { C, bigBikeRider, eventPhotographer, networkKeeper, webCoder, laptop } from './cast.mjs';
const lab = ([l, c, h]) => [
	l,
	c * Math.cos((h * Math.PI) / 180),
	c * Math.sin((h * Math.PI) / 180)
];
// blend in OKLab so a sky never passes through unrelated hues
const mix = (a, b, t) => {
	const p = lab(a),
		q = lab(b),
		[l, x, y] = p.map((v, i) => v + (q[i] - v) * Math.max(0, Math.min(1, t)));
	return [l, Math.hypot(x, y), (Math.atan2(y, x) * 180) / Math.PI];
};
const grad = (a, b, y0, y1) => (x, y) => mix(a, b, (y - y0) / (y1 - y0));
const pine = (x, y, s, c = [0.55, 0.12, 145]) =>
	T(
		x,
		y,
		s,
		P(R(-5, -16, 10, 16), [0.45, 0.06, 50], { s: 9 }) +
			P(
				[
					[0, -62],
					[32, -12],
					[-32, -12]
				],
				c,
				{ s: 22 }
			) +
			P(
				[
					[0, -86],
					[26, -40],
					[-26, -40]
				],
				[c[0] + 0.05, c[1], c[2] - 4],
				{ s: 20 }
			) +
			P(
				[
					[0, -106],
					[19, -66],
					[-19, -66]
				],
				[c[0] + 0.1, c[1], c[2] - 8],
				{ s: 16 }
			)
	);
const hill = (pts, c, s = 46) => P(pts, c, { s, z: 0.5, k: 0.2 });
// Decoration beside written text, so the pictures carry no text of their own.
const wrap = (w, h, body) =>
	`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

/** A search that finds nothing: the network keeper holds a cable that came apart. */
export function lost() {
	reseed(91);
	return wrap(
		420,
		330,
		T(210, 316, 1, networkKeeper({ unplugged: true })) +
			S('M62 310H-10', C.lime, 7) +
			S('M276 200C330 240 300 310 430 310', C.lime, 7)
	);
}

/** An address that leads nowhere: the big-bike rider stops at a signpost that points both ways. */
export function wrongTurn() {
	reseed(37);
	const board = (y, dir, c) =>
		P(
			[
				[-46 * dir, y - 17],
				[40 * dir, y - 17],
				[62 * dir, y],
				[40 * dir, y + 17],
				[-46 * dir, y + 17]
			],
			c,
			{ s: 20, z: 0.3 }
		) +
		S(
			`M${-28 * dir} ${y}L${30 * dir} ${y}M${18 * dir} ${y - 8}L${30 * dir} ${y}L${18 * dir} ${y + 8}`,
			'#fff',
			5
		);
	return wrap(
		520,
		370,
		T(
			432,
			350,
			1,
			F(E(0, 0, 40, 6, 12), '#15131c', 0.18) +
				P(R(-7, -262, 14, 262), [0.55, 0.08, 52], { s: 14 }) +
				board(-226, 1, C.limeD) +
				board(-182, -1, C.coral)
		) + T(176, 350, 1, bigBikeRider({ lost: true }))
	);
}

/** Something broke: the web coder holds their head behind a cracked, smoking laptop. */
export function brokenLaptop() {
	reseed(53);
	const wood = [0.55, 0.08, 52];
	const smoke = (x, y, r, l) => P(E(x, y, r, r * 0.9, 9), [l, 0.008, 265], { s: r * 0.8, k: 0.14 });
	return wrap(
		420,
		330,
		F(E(210, 316, 150, 10, 16), '#15131c', 0.18) +
			T(200, 238, 1, webCoder({ alarmed: true })) +
			P(R(92, 246, 12, 70), wood, { s: 12 }) +
			P(R(316, 246, 12, 70), wood, { s: 12 }) +
			P(RR(66, 236, 288, 14, 3), [0.68, 0.09, 60], { s: 26 }) +
			smoke(266, 168, 11, 0.74) +
			smoke(284, 140, 16, 0.8) +
			smoke(304, 102, 21, 0.86) +
			T(200, 238, 0.86, laptop(1, true), 3)
	);
}

/** The page did not come out: the event photographer holds up a spoiled print. */
export function spoiledPrint() {
	reseed(19);
	return wrap(300, 330, T(126, 316, 1, eventPhotographer({ spoiled: true })));
}

/**
 * All four together, for the login page. The people stay in the lowest 500 of 900, so a phone can
 * show only that part, and a tall screen gets more sky.
 */
export function crew() {
	reseed(71);
	const W = 800,
		H = 900;
	const cloud = (x, y, s) =>
		T(
			x,
			y,
			s,
			P(
				[
					[-60, 14],
					[-52, -8],
					[-28, -14],
					[-12, -34],
					[16, -34],
					[30, -16],
					[54, -10],
					[62, 14]
				],
				[0.98, 0.005, 240],
				{ s: 24, k: 0.12 }
			)
		);
	return wrap(
		W,
		H,
		P(R(-20, -20, W + 40, 760), grad([0.8, 0.1, 235], [0.95, 0.05, 110], 0, 640), {
			s: 100,
			z: 0,
			j: 0.012
		}) +
			P(E(640, 130, 46, 46, 11), C.butter, { s: 26, k: 0.12 }) +
			cloud(150, 120, 1.3) +
			cloud(470, 250, 1) +
			hill(
				[
					[-30, 700],
					[120, 440],
					[210, 520],
					[310, 400],
					[520, 700]
				],
				[0.78, 0.075, 225]
			) +
			hill(
				[
					[360, 700],
					[540, 450],
					[630, 520],
					[730, 420],
					[860, 700]
				],
				[0.82, 0.07, 215]
			) +
			hill(
				[
					[-20, 780],
					[-20, 640],
					[180, 600],
					[420, 640],
					[640, 596],
					[820, 636],
					[820, 780]
				],
				[0.82, 0.15, 128],
				56
			) +
			pine(40, 690, 1.3) +
			pine(410, 670, 1) +
			pine(770, 680, 1.35) +
			P(
				[
					[-20, 690],
					[820, 690],
					[820, 920],
					[-20, 920]
				],
				[0.75, 0.17, 131],
				{ s: 62, z: 0.04 }
			) +
			T(182, 800, 1, bigBikeRider()) +
			T(560, 778, 1, networkKeeper()) +
			T(405, 852, 1.04, eventPhotographer()) +
			T(682, 812, 0.9, webCoder()) +
			P(R(596, 822, 12, 58), [0.55, 0.08, 52], { s: 12 }) +
			P(R(758, 822, 12, 58), [0.55, 0.08, 52], { s: 12 }) +
			P(RR(580, 810, 206, 14, 3), [0.68, 0.09, 60], { s: 26 }) +
			T(682, 811, 0.8, laptop())
	);
}
