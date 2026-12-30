// @ts-nocheck
// The pictures on the site. Name the characters by what they do, never by a person's name.
import { P, E, F, S, R, RR, T, reseed } from './poly.mjs';
import {
	C,
	bigBikeRider,
	eventPhotographer,
	networkKeeper,
	webCoder,
	eye,
	laptop,
	mug,
	photo
} from './cast.mjs';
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

/** A search that finds nothing: the network keeper tries to put a loose cable back in. */
export function lost({ moving = false } = {}) {
	reseed(91);
	const css = `
.try{animation:try 4.5s ease-in-out infinite}
@keyframes try{0%,12%,100%{transform:none}20%{transform:translate(-14px,5px)}26%{transform:translate(4px,2px)}34%{transform:translate(-14px,-5px)}40%,46%{transform:translate(5px,0)}54%,66%{transform:translate(-20px,0)}70%{transform:translate(12px,-4px)}78%{transform:none}}
.puzzled{animation:puzzled 4.5s ease-in-out infinite}
@keyframes puzzled{0%,12%,100%{transform:none}20%,34%{transform:translateY(3px) rotate(-4deg)}46%{transform:none}54%,66%{transform:translateY(4px) rotate(-6deg)}72%{transform:translateY(-4px) rotate(3deg)}84%{transform:rotate(-2deg)}}
.blink{animation:blink 4.5s linear infinite}
@keyframes blink{0%,74%,80%,86%,100%{transform:none}77%,83%{transform:scaleY(.1)}}`;
	return wrap(
		420,
		330,
		(moving ? `<style>${css}</style>` : '') +
			T(210, 316, 1, networkKeeper({ unplugged: true })) +
			S('M62 310H-10', C.lime, 7)
	);
}

/** An address that leads nowhere: the big-bike rider stops at a signpost that points both ways. */
export function wrongTurn({ moving = false } = {}) {
	reseed(37);
	// The head turns by swapping to its mirror image while it is a little narrower.
	const css = `
.look{animation:look 5s infinite}
@keyframes look{0%,34%{transform:none}37%{transform:scaleX(.72);animation-timing-function:step-end}38%{transform:scaleX(-.72)}41%,56%{transform:scaleX(-1) rotate(3deg)}60%,72%{transform:scaleX(-1) rotate(-5deg)}75%{transform:scaleX(-.72);animation-timing-function:step-end}76%{transform:scaleX(.72)}79%{transform:rotate(-5deg)}90%,100%{transform:none}}
.sign-0,.sign-1{animation:sign 5s ease-in-out infinite}
.sign-1{animation-delay:-2.5s}
@keyframes sign{0%,10%,40%,100%{transform:none}16%{transform:rotate(-5deg)}24%{transform:rotate(4deg)}32%{transform:rotate(-2deg)}}`;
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
		(moving ? `<style>${css}</style>` : '') +
			T(
				432,
				350,
				1,
				F(E(0, 0, 40, 6, 12), '#15131c', 0.18) +
					P(R(-7, -262, 14, 262), [0.55, 0.08, 52], { s: 14 }) +
					T(0, -226, 1, board(0, 1, C.limeD), 0, 'sign-0') +
					T(0, -182, 1, board(0, -1, C.coral), 0, 'sign-1')
			) +
			T(176, 350, 1, bigBikeRider({ lost: true }))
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
 * A page is on its way: the web coder types, and a small web page fills up next to them. It holds
 * still at its last frame, with the page complete, unless `moving`.
 */
export function building({ moving = false } = {}) {
	reseed(64);
	const wood = [0.55, 0.08, 52];
	// Each part of the page appears at its own moment, then all of them leave together.
	const parts = [];
	const part = (x, y, body) => {
		parts.push(body);
		return T(x, y, 1, body, 0, `part-${parts.length - 1}`);
	};
	const line = (x, y, w, c) => part(x, y, F(RR(0, 0, w, 7, 2), c));
	const picture = (x, y, kind) =>
		part(
			x,
			y,
			F(
				RR(0, 0, 44, 32, 4),
				[
					[0.88, 0.08, 220],
					[0.5, 0.13, 350],
					[0.9, 0.07, 80]
				][kind]
			) +
				[
					F(E(33, 9, 4, 4, 8), C.butter) +
						F(
							[
								[4, 32],
								[16, 12],
								[30, 32]
							],
							C.limeD
						) +
						F(
							[
								[22, 32],
								[32, 19],
								[42, 32]
							],
							C.lime
						),
					F(
						[
							[8, 0],
							[15, 0],
							[26, 32],
							[10, 32]
						],
						C.butter,
						0.7
					) +
						F(
							[
								[28, 0],
								[35, 0],
								[32, 32],
								[16, 32]
							],
							C.coral,
							0.8
						),
					F(E(16, 15, 6, 6, 9), C.skin2) +
						F(E(29, 16, 6, 6, 9), C.skin) +
						F(
							[
								[6, 32],
								[10, 22],
								[22, 22],
								[24, 32]
							],
							C.teal
						) +
						F(
							[
								[21, 32],
								[24, 23],
								[35, 23],
								[39, 32]
							],
							C.coral
						)
				][kind]
		);
	const site =
		P(RR(0, 0, 164, 132, 8), C.white, { s: 40, z: 0.1, k: 0.1, j: 0.006 }) +
		F(RR(0, 0, 164, 18, 6), C.ink) +
		F(E(12, 9, 3, 3, 7), C.coral) +
		F(E(22, 9, 3, 3, 7), C.butter) +
		F(E(32, 9, 3, 3, 7), C.lime) +
		line(12, 28, 52, C.limeD) +
		line(12, 41, 100, C.grey) +
		picture(12, 56, 0) +
		picture(60, 56, 1) +
		picture(108, 56, 2) +
		line(12, 98, 38, C.ink) +
		line(12, 111, 124, C.grey);
	const cycle = 5;
	const css = `
.nod{animation:nod 1.2s ease-in-out infinite}
@keyframes nod{50%{transform:translateY(3px) rotate(1.5deg)}}
.blink{animation:blink 3.7s linear infinite}
@keyframes blink{0%,94%,100%{transform:none}97%{transform:scaleY(.1)}}
.tap-left,.tap-right{animation:tap .34s ease-in-out infinite}
.tap-right{animation-name:tap-back;animation-duration:.42s}
@keyframes tap{50%{transform:rotate(9deg)}}
@keyframes tap-back{50%{transform:rotate(-9deg)}}
.float{animation:float 3s ease-in-out infinite}
@keyframes float{50%{transform:translateY(-5px)}}
.steam{animation:steam 2.4s ease-in-out infinite}
@keyframes steam{0%{opacity:0;transform:translateY(5px)}50%{opacity:1}100%{opacity:0;transform:translateY(-7px)}}
${parts
	.map((_, i) => {
		const start = 4 + i * 9;
		return `.part-${i}{animation:part-${i} ${cycle}s linear infinite}
@keyframes part-${i}{0%,${start}%{transform:scaleX(0);opacity:1}${start + 7}%,94%{transform:none;opacity:1}99%,100%{transform:none;opacity:0}}`;
	})
	.join('\n')}`;
	return wrap(
		460,
		330,
		(moving ? `<style>${css}</style>` : '') +
			F(E(200, 316, 180, 10, 16), '#15131c', 0.18) +
			T(270, 34, 1, site, 0, 'float') +
			T(172, 238, 1, webCoder({ typing: true })) +
			P(R(46, 246, 12, 70), wood, { s: 12 }) +
			P(R(342, 246, 12, 70), wood, { s: 12 }) +
			P(RR(20, 236, 360, 14, 3), [0.68, 0.09, 60], { s: 26 }) +
			// The keyboard lies on the desk, in front of the coder.
			P(
				[
					[112, 226],
					[232, 226],
					[242, 238],
					[102, 238]
				],
				[0.82, 0.012, 265],
				{ s: 24, z: 0.2 }
			) +
			S('M120 230L224 230M116 234L228 234', C.grey, 2, 'stroke-dasharray="6 5"') +
			T(
				300,
				237,
				0.86,
				mug() + S('M-6 -50L-2 -58L-7 -66M7 -50L11 -58L6 -66', C.grey, 3, 'class="steam"')
			)
	);
}

/** Another wait: the event photographer takes pictures, and the prints appear on a line above. */
export function shooting({ moving = false } = {}) {
	reseed(82);
	const cycle = 6;
	const css = `
.nod{animation:nod ${cycle / 3}s ease-in-out infinite}
@keyframes nod{0%,30%,100%{transform:none}12%{transform:translateY(3px) rotate(3deg)}}
.lift{animation:lift ${cycle / 3}s ease-in-out infinite}
@keyframes lift{0%,30%,100%{transform:none}12%{transform:translateY(-9px)}}
.flash{opacity:0;animation:flash ${cycle / 3}s linear infinite}
@keyframes flash{0%,11%{opacity:0;transform:scale(.2)}14%{opacity:1;transform:scale(1)}24%,100%{opacity:0;transform:scale(1.35)}}
${[0, 1, 2]
	.map((i) => {
		const start = Math.round((i * 100) / 3 + 5);
		return `.print-${i}{animation:print-${i} ${cycle}s ease-out infinite}
@keyframes print-${i}{0%,${start}%{opacity:0;transform:translateY(46px) scale(.3) rotate(0)}${start + 5}%{opacity:1;transform:scale(1.08) rotate(9deg)}${start + 10}%{transform:rotate(-6deg)}${start + 15}%{transform:rotate(3deg)}${start + 20}%,95%{opacity:1;transform:none}100%{opacity:0;transform:none}}`;
	})
	.join('\n')}`;
	const star = Array.from({ length: 16 }, (_, i) => {
		const a = (i * Math.PI) / 8,
			r = i % 2 ? 17 : i % 4 ? 38 : 56;
		return [Math.cos(a) * r, Math.sin(a) * r];
	});
	const print = (x, y, i, r) =>
		T(
			x,
			y,
			1,
			T(0, 38, 1.05, photo(1, 0, i)) + P(RR(-5, -8, 10, 20, 2), C.lime, { s: 8 }),
			r,
			`print-${i}`
		);
	return wrap(
		460,
		400,
		(moving ? `<style>${css}</style>` : '') +
			S('M14 14L110 34L230 42L350 34L446 14', [0.55, 0.08, 52], 3) +
			print(96, 32, 0, -4) +
			print(230, 42, 1, 2) +
			print(364, 32, 2, 4) +
			T(230, 392, 0.86, eventPhotographer({ shooting: true })) +
			(moving ? T(230, 266, 1, F(star, C.butter) + T(0, 0, 0.6, F(star, '#fff')), 0, 'flash') : '')
	);
}

/** No albums yet: the big-bike rider is bringing the first ones, strapped to the back of the bike. */
export function riding({ moving = false } = {}) {
	reseed(28);
	const W = 520;
	const css = `
.spin{animation:spin .7s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.bob{animation:bob .45s ease-in-out infinite}
@keyframes bob{50%{transform:translateY(-3px)}}
.trees{animation:pass 5s linear infinite}
.road{animation:pass 1.6s linear infinite}
@keyframes pass{to{transform:translateX(-${W}px)}}
.album-0,.album-1{animation:hop .9s ease-in-out infinite}
.album-1{animation-delay:-.4s}
@keyframes hop{0%,40%,100%{transform:none}20%{transform:translateY(-7px) rotate(-4deg)}}`;
	// Drawn twice, one width apart, so that the second takes over where the first ends.
	const twice = (body, cls) => T(0, 0, 1, body + T(W, 0, 1, body), 0, cls);
	const fade =
		'<linearGradient id="g"><stop stop-color="#000"/><stop offset=".16" stop-color="#fff"/><stop offset=".84" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="520" height="370"><path fill="url(#g)" d="M0 0H520V370H0Z"/></mask>';
	// An album stands on its lowest edge, and hops from there.
	const album = (x, y, turn, col, kind, i) =>
		T(
			x,
			y,
			1,
			F(RR(-29, -70, 66, 68, 3), C.white) +
				S('M34 -66V-6', C.grey, 1.5) +
				P(RR(-34, -72, 66, 72, 5), col, { s: 24, z: 0.3 }) +
				F(R(-34, -68, 9, 64), C.ink, 0.25) +
				T(4, -36, 0.7, photo(1, 0, kind)),
			turn,
			`album-${i}`
		);
	const dashes = [0, 130, 260, 390].map((x) => F(RR(x + 20, 351, 70, 6, 2), '#fff')).join('');
	return wrap(
		W,
		370,
		(moving ? `<style>${css}</style>` : '') +
			`<defs>${fade}</defs><g mask="url(#m)">` +
			twice(
				pine(60, 336, 1.5) +
					pine(150, 336, 1.05, [0.62, 0.13, 140]) +
					pine(290, 336, 1.7) +
					pine(385, 336, 1.15, [0.62, 0.13, 140]) +
					pine(470, 336, 1.35),
				'trees'
			) +
			F(R(0, 334, W, 36), [0.52, 0.015, 270]) +
			twice(dashes, 'road') +
			'</g>' +
			T(
				278,
				350,
				0.92,
				album(-118, -148, -13, C.coral, 0, 0) +
					album(-96, -140, 5, C.butter, 2, 1) +
					bigBikeRider({ riding: true }) +
					// The strap that holds them.
					S('M-140 -146L-130 -166L-62 -156L-56 -138', C.lime, 5),
				0,
				'bob'
			)
	);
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

/**
 * The top of README.md: the event photographer takes pictures among the others, and the prints hang
 * above. One file for everyone, so it asks the device itself whether it may move.
 */
export function welcome() {
	reseed(97);
	const W = 1200,
		H = 460;
	const cycle = 8;
	const kinds = [0, 1, 2, 0, 1, 2];
	const css = `
.flash{opacity:0}
@media (prefers-reduced-motion:no-preference){
.nod{animation:nod ${cycle / 4}s ease-in-out infinite}
@keyframes nod{0%,30%,100%{transform:none}12%{transform:translateY(3px) rotate(3deg)}}
.lift{animation:lift ${cycle / 4}s ease-in-out infinite}
@keyframes lift{0%,30%,100%{transform:none}12%{transform:translateY(-9px)}}
.flash{animation:flash ${cycle / 4}s linear infinite}
@keyframes flash{0%,11%{opacity:0;transform:scale(.2)}14%{opacity:1;transform:scale(1)}24%,100%{opacity:0;transform:scale(1.35)}}
${kinds.map((_, i) => `.sway-${i}{animation:sway ${3 + (i % 3) * 0.5}s ${-i * 0.7}s ease-in-out infinite}`).join('\n')}
@keyframes sway{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
}`;
	const star = Array.from({ length: 16 }, (_, i) => {
		const a = (i * Math.PI) / 8,
			r = i % 2 ? 17 : i % 4 ? 38 : 56;
		return [Math.cos(a) * r, Math.sin(a) * r];
	});
	const print = ([x, y], i) =>
		T(
			x,
			y,
			1,
			T(0, 38, 1.05, photo(1, 0, kinds[i])) + P(RR(-5, -8, 10, 20, 2), C.lime, { s: 8 }),
			0,
			`sway-${i}`
		);
	return wrap(
		W,
		H,
		`<style>${css}</style><clipPath id="edge"><rect width="${W}" height="${H}" rx="28"/></clipPath><g clip-path="url(#edge)">` +
			P(R(-20, -20, W + 40, 400), grad([0.8, 0.1, 235], [0.95, 0.05, 110], 0, 360), {
				s: 100,
				z: 0,
				j: 0.012
			}) +
			hill(
				[
					[-30, 380],
					[130, 190],
					[250, 270],
					[380, 170],
					[600, 380]
				],
				[0.78, 0.075, 225]
			) +
			hill(
				[
					[560, 380],
					[770, 180],
					[900, 260],
					[1050, 160],
					[1240, 380]
				],
				[0.82, 0.07, 215]
			) +
			hill(
				[
					[-20, 420],
					[-20, 320],
					[260, 290],
					[600, 322],
					[920, 288],
					[1220, 318],
					[1220, 420]
				],
				[0.82, 0.15, 128],
				56
			) +
			pine(44, 372, 1.25) +
			pine(478, 352, 0.9) +
			pine(1160, 368, 1.3) +
			P(R(-20, 362, W + 40, 120), [0.75, 0.17, 131], { s: 62, z: 0.04 }) +
			S('M-10 8L150 34L400 50L600 54L800 50L1050 34L1210 8', [0.55, 0.08, 52], 3) +
			[
				[120, 29],
				[270, 42],
				[430, 51],
				[770, 51],
				[930, 42],
				[1080, 29]
			]
				.map(print)
				.join('') +
			T(250, 428, 0.92, bigBikeRider()) +
			T(600, 436, 1, eventPhotographer({ shooting: true })) +
			T(600, 290, 1.1, F(star, C.butter) + T(0, 0, 0.6, F(star, '#fff')), 0, 'flash') +
			T(790, 422, 0.96, networkKeeper()) +
			T(985, 396, 0.94, webCoder()) +
			P(R(892, 406, 12, 46), [0.55, 0.08, 52], { s: 12 }) +
			P(R(1066, 406, 12, 46), [0.55, 0.08, 52], { s: 12 }) +
			P(RR(876, 394, 218, 14, 3), [0.68, 0.09, 60], { s: 26 }) +
			T(985, 395, 0.82, laptop()) +
			'</g>'
	);
}

const heart = [
	[0, 30],
	[-30, 0],
	[-33, -16],
	[-20, -29],
	[-7, -26],
	[0, -15],
	[7, -26],
	[20, -29],
	[33, -16],
	[30, 0]
];
/** Favorites: the network keeper and the event photographer under the prints they like best. */
export function keepsake({ moving = false } = {}) {
	reseed(83);
	const css = `
.float{animation:float 3s ease-in-out infinite}
@keyframes float{50%{transform:translateY(-6px)}}
.beat{animation:beat 1.8s ease-in-out infinite}
@keyframes beat{0%,40%,100%{transform:none}12%{transform:scale(1.14)}24%{transform:scale(.97)}}`;

	const pinned = (x, y, size, kind, r) =>
		T(x, y, size, photo(1, 0, kind) + T(30, 28, 0.42, P(heart, C.coral, { s: 16 })), r, 'float');
	return wrap(
		460,
		400,
		(moving ? `<style>${css}</style>` : '') +
			pinned(66, 96, 1.2, 0, -8) +
			pinned(394, 96, 1.2, 2, 8) +
			T(230, 76, 1.5, P(heart, C.coral, { s: 20 }), 0, 'beat') +
			T(140, 390, 0.84, networkKeeper()) +
			T(320, 390, 0.84, eventPhotographer())
	);
}

/**
 * Liking a photo: the web coder gives a large print a heart. Fills the top of a dialog, so it has
 * its own background and the coder is cut off by the lower edge.
 */
export function liking({ moving = false } = {}) {
	reseed(84);
	const cycle = 3.6;
	const css = `
.pop{animation:pop ${cycle}s ease-out infinite}
@keyframes pop{0%,14%{transform:scale(0)}22%{transform:scale(1.25)}28%{transform:scale(.92)}34%,94%{transform:none}100%{transform:scale(0)}}
.nod{animation:nod ${cycle}s ease-in-out infinite}
@keyframes nod{0%,14%,40%,100%{transform:none}24%{transform:translateY(-7px)}}
.sway{animation:sway 4s ease-in-out infinite}
@keyframes sway{50%{transform:rotate(3deg)}}
${[0, 1, 2, 3]
	.map((i) => {
		const start = 20 + i * 7;
		return `.rise-${i}{animation:rise-${i} ${cycle}s ease-out infinite}
@keyframes rise-${i}{0%,${start}%{opacity:0;transform:translateY(46px) scale(.3)}${start + 10}%{opacity:1}${start + 34}%,100%{opacity:0;transform:translateY(-34px)}}`;
	})
	.join('\n')}`;
	const small = (x, y, size, i, r) =>
		T(x, y, size, P(heart, i % 2 ? [0.8, 0.12, 20] : C.coral, { s: 18 }), r, `rise-${i}`);
	return wrap(
		480,
		230,
		(moving ? `<style>${css}</style>` : '') +
			P(R(-10, -10, 500, 250), grad([0.93, 0.045, 20], [0.96, 0.04, 70], 0, 230), {
				s: 70,
				z: 0,
				j: 0.01
			}) +
			T(62, 84, 1.25, photo(1, 0, 0), -12, 'sway') +
			T(196, 252, 1.12, webCoder(), 0, 'nod') +
			T(
				350,
				118,
				2.5,
				photo(1, 0, 2) + T(23, 23, 0.46, P(heart, C.coral, { s: 15 }), 0, 'pop'),
				6
			) +
			small(262, 52, 0.42, 0, -12) +
			small(446, 48, 0.5, 1, 14) +
			small(118, 40, 0.34, 2, 10) +
			small(450, 128, 0.32, 3, -8)
	);
}

/**
 * Deleting an album: the event photographer waves goodbye to the prints, which drop into a bin.
 * Fills the top of a dialog, as in `liking`.
 */
export function farewell({ moving = false } = {}) {
	reseed(47);
	const cycle = 5;
	const css = `
.nod{animation:nod ${cycle}s ease-in-out infinite}
@keyframes nod{0%,100%{transform:none}20%,70%{transform:translateY(3px) rotate(4deg)}45%{transform:translateY(1px) rotate(1deg)}}
.wave{animation:wave 1s ease-in-out infinite}
@keyframes wave{0%,100%{transform:rotate(-14deg)}50%{transform:rotate(16deg)}}
.lid{animation:lid ${cycle}s ease-in infinite}
@keyframes lid{0%,68%{transform:none}76%{transform:rotate(-104deg)}79%{transform:rotate(-94deg)}82%,92%{transform:rotate(-104deg)}100%{transform:none}}
.bin{animation:bin ${cycle}s ease-out infinite}
@keyframes bin{0%,75%{transform:none}77%{transform:scale(1.05,.94)}80%{transform:scale(.98,1.03)}84%,100%{transform:none}}
${[0, 1, 2]
	.map((i) => {
		const start = 2 + i * 18;
		const y = [44, 104, 200][i];
		return `.drop-${i}{animation:drop-${i} ${cycle}s ease-in infinite}
@keyframes drop-${i}{0%,${start}%{transform:translateY(${-80 - y}px) rotate(${[-24, 20, -16][i]}deg)}${start + 24}%,100%{transform:translateY(${166 - y}px) rotate(${[8, -10, 6][i]}deg)}}`;
	})
	.join('\n')}`;
	const metal = [0.7, 0.035, 250];
	const print = (x, y, i, r) => T(x, y, 0.92, photo(1, r, i), 0, `drop-${i}`);
	const bin =
		P(
			[
				[-56, -112],
				[56, -112],
				[46, 0],
				[-46, 0]
			],
			metal,
			{ s: 26, z: 0.5, k: 0.26 }
		) +
		S('M-28 -92L-23 -14M0 -92L0 -14M28 -92L23 -14', [0.56, 0.035, 250], 5) +
		P(RR(-62, -120, 124, 14, 4), [0.78, 0.03, 250], { s: 16 });
	// Drawn from its hinge, standing open.
	const lid = T(
		62,
		-120,
		1,
		T(
			0,
			0,
			1,
			P(
				[
					[-128, -2],
					[-116, -16],
					[-14, -16],
					[0, -2]
				],
				[0.78, 0.03, 250],
				{ s: 18 }
			) + P(RR(-78, -26, 28, 11, 4), [0.56, 0.035, 250], { s: 10 }),
			104
		),
		0,
		'lid'
	);
	return wrap(
		480,
		230,
		(moving ? `<style>${css}</style>` : '') +
			P(R(-10, -10, 500, 250), grad([0.9, 0.04, 255], [0.95, 0.03, 310], 0, 230), {
				s: 70,
				z: 0,
				j: 0.01
			}) +
			T(140, 330, 1.02, eventPhotographer({ farewell: true })) +
			F(E(346, 222, 74, 8, 14), '#15131c', 0.16) +
			T(346, 222, 1, lid) +
			F(E(346, 104, 54, 7, 12), C.dark) +
			print(340, 44, 0, -14) +
			print(354, 104, 1, 10) +
			(moving ? print(344, 200, 2, -6) : '') +
			T(346, 222, 1, bin, 0, 'bin')
	);
}

/**
 * Deleting photos: the web coder watches prints go through a shredder.
 * Fills the top of a dialog, as in `liking`.
 */
export function shredding({ moving = false } = {}) {
	reseed(61);
	const cycle = 5;
	const css = `
.print{animation:print ${cycle}s linear infinite}
@keyframes print{0%{transform:translateY(-150px)}9%{transform:translateY(-22px)}13%{transform:translateY(-28px)}50%,100%{transform:translateY(62px)}}
.strips{animation:strips ${cycle}s linear infinite}
@keyframes strips{0%,16%{transform:translateY(-66px)}50%{transform:none}60%,100%{transform:translateY(74px)}}
.later{animation-delay:${-cycle / 2}s}
.shake{animation:shake .16s linear infinite}
@keyframes shake{50%{transform:translate(.8px,-1px)}}
.nod{animation:nod ${cycle / 2}s ease-in-out infinite}
@keyframes nod{0%,100%{transform:none}50%{transform:translateY(3px) rotate(2deg)}}
.lamp{animation:lamp 1s steps(1) infinite}
@keyframes lamp{50%{opacity:.25}}`;
	const metal = [0.7, 0.035, 250];
	const colours = [C.lime, [0.88, 0.08, 220], C.butter, '#fff', C.coral, C.teal];
	const strip = (x, y, h, i) => F(RR(x, y, 6, h, 1), colours[i % colours.length]);
	const strips = (first, cls) =>
		T(
			0,
			0,
			1,
			[-25, -16, -7, 2, 11, 20].map((x, i) => strip(x, 0, 40 + ((i * 7) % 15), i + first)).join(''),
			0,
			cls
		);
	// They lie at the bottom, crossing each other.
	const pile = Array.from({ length: 22 }, (_, i) =>
		T(-40 + ((i * 37) % 80), 74 - ((i * 13) % 16), 1, strip(-3, -12, 26, i), (i * 67) % 180)
	).join('');
	const print = (i, y, cls) => T(0, y, 1, photo(0.95, 0, i), 0, cls);
	const shredder =
		(moving ? print(0, -30, 'print') + print(1, -30, 'print later') : print(0, -30)) +
		F(RR(-52, 6, 104, 88, 6), [0.42, 0.03, 262]) +
		// Only to be seen through the window.
		`<clipPath id="window"><path d="M-52 6H52V94H-52Z"/></clipPath><g clip-path="url(#window)">${moving ? strips(0, 'strips') + strips(3, 'strips later') : strips(0)}</g>` +
		pile +
		// Light on the window.
		F(
			[
				[-40, 10],
				[-20, 10],
				[-38, 90],
				[-52, 90],
				[-52, 60]
			],
			'#fff',
			0.14
		) +
		P(RR(-60, 86, 120, 14, 4), metal, { s: 18 }) +
		T(
			0,
			0,
			1,
			P(
				[
					[-54, -30],
					[54, -30],
					[66, -16],
					[66, 12],
					[-66, 12],
					[-66, -16]
				],
				metal,
				{ s: 22, z: 0.5, k: 0.26 }
			) +
				F(RR(-42, -28, 84, 7, 3), C.dark) +
				F(RR(-52, -6, 34, 9, 4), [0.56, 0.035, 250]) +
				T(48, -2, 1, F(E(0, 0, 5, 5, 8), C.coral), 0, 'lamp'),
			0,
			'shake'
		);
	return wrap(
		480,
		230,
		(moving ? `<style>${css}</style>` : '') +
			P(R(-10, -10, 500, 250), grad([0.93, 0.04, 200], [0.94, 0.04, 320], 0, 230), {
				s: 70,
				z: 0,
				j: 0.01
			}) +
			T(142, 206, 0.96, webCoder({ alarmed: true, nodding: true })) +
			P(R(-10, 204, 500, 40), [0.74, 0.07, 65], { s: 40, z: 0.2 }) +
			F(E(340, 213, 76, 6, 14), '#15131c', 0.16) +
			T(340, 112, 1, shredder)
	);
}

/**
 * Leaving without saving: the big-bike rider is off, and the sheets with the changes blow away.
 * Not prints, because photos that were uploaded stay. Fills the top of a dialog, as in `liking`.
 */
export function leaving({ moving = false } = {}) {
	reseed(29);
	const W = 480;
	const css = `
.spin{animation:spin .7s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.bob{animation:bob .45s ease-in-out infinite}
@keyframes bob{50%{transform:translateY(-2px)}}
.trees{animation:pass 6s linear infinite}
.road{animation:pass 1.8s linear infinite}
@keyframes pass{to{transform:translateX(-${W}px)}}
${[0, 1, 2]
	.map((i) => {
		const [x, y] = [
			[110, 50],
			[64, 20],
			[150, 78]
		][i];
		return `.sheet-${i}{animation:sheet-${i} 3.6s linear ${-1.2 * i}s infinite}
@keyframes sheet-${i}{0%{opacity:0;transform:translate(${x}px,${y}px) scale(.3) rotate(50deg)}14%{opacity:1}50%{transform:translate(${x * 0.35}px,${y * 0.1}px) rotate(-12deg)}86%{opacity:1}100%{opacity:0;transform:translate(-90px,-34px) rotate(-70deg)}}`;
	})
	.join('\n')}`;
	// Drawn twice, one width apart, so that the second takes over where the first ends.
	const twice = (body, cls) => T(0, 0, 1, body + T(W, 0, 1, body), 0, cls);
	const sheet = (x, y, size, i, r) =>
		T(
			x,
			y,
			size,
			F(RR(-21, -27, 48, 60, 3), '#1c1b22', 0.12) +
				F(RR(-24, -30, 48, 60, 3), '#fff') +
				F(RR(-17, -22, 22, 6, 2), [C.limeD, C.coral, C.teal][i]) +
				F(RR(-17, -10, 34, 5, 2), C.grey) +
				F(RR(-17, 0, 34, 5, 2), C.grey) +
				F(RR(-17, 10, 34, 5, 2), C.grey) +
				F(RR(-17, 20, 20, 5, 2), C.grey),
			r,
			`sheet-${i}`
		);
	return wrap(
		W,
		230,
		(moving ? `<style>${css}</style>` : '') +
			P(R(-10, -10, 500, 250), grad([0.86, 0.075, 232], [0.95, 0.045, 95], 0, 200), {
				s: 70,
				z: 0,
				j: 0.01
			}) +
			twice(
				pine(46, 206, 0.95) +
					pine(120, 206, 0.7, [0.62, 0.13, 140]) +
					pine(236, 206, 1.05) +
					pine(330, 206, 0.75, [0.62, 0.13, 140]) +
					pine(420, 206, 0.9),
				'trees'
			) +
			F(R(0, 200, W, 30), [0.52, 0.015, 270]) +
			twice([0, 120, 240, 360].map((x) => F(RR(x + 25, 217, 62, 5, 2), '#fff')).join(''), 'road') +
			sheet(120, 84, 0.84, 0, -14) +
			sheet(52, 48, 0.7, 1, 16) +
			sheet(66, 142, 0.76, 2, 24) +
			T(316, 214, 0.62, bigBikeRider({ riding: true }), 0, 'bob')
	);
}

/**
 * What deleting an account does: the network keeper pulls the plug, and the name tags fall off the
 * prints, which stay on the line. Has its own background, as in `liking`.
 */
export function nameless({ moving = false } = {}) {
	reseed(63);
	const cycle = 6;
	const css = `
.try{animation:try ${cycle}s ease-in-out infinite}
@keyframes try{0%,6%,96%,100%{transform:translate(-16px,0)}12%{transform:translate(8px,-4px)}18%,90%{transform:none}}
.puzzled{animation:puzzled ${cycle}s ease-in-out infinite}
@keyframes puzzled{0%,6%,100%{transform:none}12%{transform:translateY(3px) rotate(3deg)}20%,90%{transform:rotate(2deg)}}
.blink{animation:blink ${cycle}s linear infinite}
@keyframes blink{0%,44%,50%,56%,100%{transform:none}47%,53%{transform:scaleY(.1)}}
.hang-0,.hang-1,.hang-2{animation:hang 3s ease-in-out infinite}
.hang-1{animation-delay:-1s}.hang-2{animation-delay:-2s}
@keyframes hang{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}}
${[0, 1, 2]
	.map((i) => {
		const start = 16 + i * 9;
		return `.tag-${i}{animation:tag-${i} ${cycle}s ease-in infinite}
@keyframes tag-${i}{0%,${start}%{opacity:1;transform:none}${start + 4}%{transform:rotate(${[16, -14, 18][i]}deg)}${start + 16}%{opacity:1;transform:translateY(120px) rotate(${[50, -40, 34][i]}deg)}${start + 17}%,90%{opacity:0;transform:translateY(120px) rotate(${[50, -40, 34][i]}deg)}91%{opacity:0;transform:none}100%{opacity:1;transform:none}}`;
	})
	.join('\n')}`;
	const tag = (i, r = 0) =>
		T(
			0,
			103,
			1,
			P(RR(-29, -10, 58, 20, 4), [C.lime, C.butter, C.coral][i], { s: 14 }) +
				F(E(-20, 0, 4.5, 4.5, 7), '#fff', 0.9) +
				F(RR(-11, -2.5, 30, 5, 2), C.ink, 0.65),
			r,
			`tag-${i}`
		);
	const print = (x, y, i) =>
		T(
			x,
			y,
			1,
			T(0, 44, 1.16, photo(1, 0, i)) +
				P(RR(-5, -8, 10, 20, 2), C.teal, { s: 8 }) +
				// In the still picture the first tag is still on, and the second is about to go.
				(moving ? tag(i) : i === 0 ? tag(0) : i === 1 ? tag(1, 22) : ''),
			0,
			`hang-${i}`
		);
	return wrap(
		480,
		230,
		(moving ? `<style>${css}</style>` : '') +
			P(R(-10, -10, 500, 250), grad([0.92, 0.04, 200], [0.95, 0.035, 130], 0, 230), {
				s: 70,
				z: 0,
				j: 0.01
			}) +
			S('M196 24L254 38L338 44L422 38L490 22', [0.55, 0.08, 52], 3) +
			print(254, 38, 0) +
			print(338, 44, 1) +
			print(422, 38, 2) +
			T(104, 292, 0.86, networkKeeper({ unplugged: true })) +
			S('M-20 287H-10', C.lime, 7)
	);
}

/**
 * The last question before an account is deleted: the web coder has packed, and the light goes
 * out. Fills the top of a dialog, as in `liking`.
 */
export function lightsOut({ moving = false } = {}) {
	reseed(71);
	const cycle = 5;
	const css = `
.dark{animation:dark ${cycle}s linear infinite}
@keyframes dark{0%,46%{opacity:0}47%{opacity:.62}49%{opacity:.1}51%,92%{opacity:.68}100%{opacity:0}}
.glow{animation:glow ${cycle}s linear infinite}
@keyframes glow{0%,46%{opacity:.55}47%{opacity:.05}49%{opacity:.45}51%,92%{opacity:0}100%{opacity:.55}}
.cord{animation:cord ${cycle}s ease-in-out infinite}
@keyframes cord{0%,36%,54%,100%{transform:none}45%{transform:translateY(13px)}}
.lamp{animation:lamp ${cycle}s ease-in-out infinite}
@keyframes lamp{0%,44%,100%{transform:none}50%{transform:rotate(4deg)}58%{transform:rotate(-3deg)}66%{transform:rotate(2deg)}74%{transform:rotate(-1deg)}82%{transform:none}}
.nod{animation:nod ${cycle}s ease-in-out infinite}
@keyframes nod{0%,30%,100%{transform:none}45%{transform:translateY(4px) rotate(2deg)}60%,90%{transform:translateY(5px) rotate(-3deg)}}`;
	const card = [0.72, 0.075, 68];
	const box =
		T(-26, -84, 0.62, laptop(1), -12) +
		T(28, -88, 0.86, photo(1, 12, 1)) +
		P(R(-62, -76, 124, 76), card, { s: 28, k: 0.22 }) +
		P(
			[
				[-62, -76],
				[-88, -52],
				[-82, -44],
				[-62, -60]
			],
			[0.79, 0.07, 72],
			{ s: 18 }
		) +
		P(
			[
				[62, -76],
				[88, -52],
				[82, -44],
				[62, -60]
			],
			[0.66, 0.08, 66],
			{ s: 18 }
		) +
		F(RR(-18, -56, 36, 11, 5), [0.5, 0.07, 60]);
	const lamp =
		S('M0 -40V26', C.dark, 4) +
		F(E(0, 58, 13, 11, 10), C.butter) +
		P(
			[
				[-13, 24],
				[13, 24],
				[42, 58],
				[-42, 58]
			],
			C.coral,
			{ s: 18 }
		);
	return wrap(
		480,
		230,
		(moving ? `<style>${css}</style>` : '') +
			P(R(-10, -10, 500, 250), grad([0.9, 0.05, 80], [0.94, 0.045, 55], 0, 200), {
				s: 70,
				z: 0,
				j: 0.01
			}) +
			P(R(-10, 198, 500, 42), [0.74, 0.06, 62], { s: 50, k: 0.16 }) +
			F(
				[
					[212, 58],
					[284, 58],
					[420, 240],
					[76, 240]
				],
				C.butter,
				moving ? undefined : 0.45
			).replace('<path', moving ? '<path class="glow"' : '<path') +
			T(166, 268, 0.98, webCoder(), 0, 'nod') +
			F(E(360, 212, 82, 8, 14), '#15131c', 0.16) +
			T(360, 212, 1, box) +
			T(270, 0, 1, S('M0 0V64', C.dark, 2.5) + F(E(0, 68, 5, 6, 8), C.coral), 0, 'cord') +
			T(248, 0, 1, lamp, 0, 'lamp') +
			(moving ? `<path class="dark" fill="#14122b" d="M0 0H480V230H0Z"/>` : '')
	);
}

/** The rest is for the top of dialogs. A scene is 480 wide, and lower when the dialog has a form. */
const stage = (moving, css, height, [top, bottom], body) =>
	wrap(
		480,
		height,
		(moving ? `<style>${css}</style>` : '') +
			P(R(-10, -10, 500, height + 20), grad(top, bottom, 0, height), { s: 70, z: 0, j: 0.01 }) +
			body
	);
const table = (y, height) =>
	P(R(-10, y, 500, height - y + 10), [0.74, 0.07, 65], { s: 40, z: 0.2 });
const shade = (x, y, w) => F(E(x, y, w, w * 0.09, 14), '#15131c', 0.16);
const line = (y) => S(`M-10 ${y - 12}L120 ${y}L300 ${y + 4}L490 ${y - 8}`, [0.55, 0.08, 52], 3);
const metal = [0.7, 0.035, 250];
const nodding = (seconds) => `
.nod{animation:nod ${seconds}s ease-in-out infinite}
@keyframes nod{0%,100%{transform:none}50%{transform:translateY(3px) rotate(2deg)}}`;

/** A folder in two halves, for what goes between them. */
const folderBack = (col) =>
	P(
		[
			[-54, -40],
			[-20, -40],
			[-10, -30],
			[54, -30],
			[54, 36],
			[-54, 36]
		],
		[col[0] - 0.12, col[1], col[2]],
		{ s: 26 }
	);
const folderFront = (col) => P(RR(-58, -14, 116, 54, 6), col, { s: 24, z: 0.4 });

/** Undoing changes: the web coder types, and the prints glide back to where they were. */
export function undoing({ moving = false } = {}) {
	reseed(91);
	const cycle = 5;
	const from = [
		[-34, 22, -16],
		[30, 40, 12],
		[14, -26, 18],
		[38, 18, -10],
		[-20, -36, 14],
		[-44, -10, -20]
	];
	const css = `
${nodding(1.2)}
.blink{animation:blink 3.7s linear infinite}
@keyframes blink{0%,47%,53%,100%{transform:none}50%{transform:scaleY(.1)}}
.tap-left,.tap-right{animation:tap .34s ease-in-out infinite}
.tap-right{animation-duration:.42s}
@keyframes tap{50%{transform:translateY(-4px)}}
.back{animation:back ${cycle}s ease-in-out infinite}
@keyframes back{0%,22%{transform:none}46%,100%{transform:rotate(-360deg)}}
${from
	.map(([x, y, r], i) => {
		const start = 20 + i * 3;
		return `.home-${i}{animation:home-${i} ${cycle}s ease-in-out infinite}
@keyframes home-${i}{0%,${start}%,100%{transform:translate(${x}px,${y}px) rotate(${r}deg)}${start + 14}%,90%{transform:none}}`;
	})
	.join('\n')}`;
	const prints = from
		.map(([x, y, r], i) => {
			const at = [-62 + (i % 3) * 62, i < 3 ? -38 : 34];
			// The still picture is on the way back: the last ones are not there yet.
			const off = !moving && i > 3 ? [x * 0.6, y * 0.6, r] : [0, 0, 0];
			return T(at[0] + off[0], at[1] + off[1], 0.8, photo(1, 0, i % 3), off[2], `home-${i}`);
		})
		.join('');
	return stage(
		moving,
		css,
		230,
		[
			[0.92, 0.045, 300],
			[0.95, 0.04, 220]
		],
		T(118, 206, 0.92, webCoder({ typing: true })) +
			table(204, 230) +
			T(118, 214, 0.62, P(RR(-78, -10, 156, 18, 5), C.dark, { s: 16 })) +
			F(RR(242, 18, 206, 172, 10), '#1c1b22', 0.12) +
			F(RR(238, 12, 206, 172, 10), '#fff') +
			T(341, 98, 1, prints) +
			T(
				226,
				44,
				1,
				P(E(0, 0, 25, 25, 12), C.lime, { s: 16 }) +
					S('M-10 -6C-4 -14 12 -12 12 2C12 14 -4 16 -10 8', C.ink, 4.5) +
					F(
						[
							[-17, -9],
							[-3, -10],
							[-10, 3]
						],
						C.ink
					),
				0,
				'back'
			)
	);
}

/** Photos that do not all fit: the network keeper beside a storage box that throws one back out. */
export function overfull({ moving = false } = {}) {
	reseed(92);
	const cycle = 4;
	const css = `
.nod{animation:nod ${cycle}s ease-in-out infinite}
@keyframes nod{0%,34%,70%,100%{transform:none}46%{transform:translateY(-4px) rotate(-3deg)}}
.out{animation:out ${cycle}s linear infinite}
@keyframes out{0%{transform:translate(0,-150px) rotate(-8deg)}24%{transform:none}28%{transform:translate(4px,5px) rotate(3deg)}46%{transform:translate(48px,-62px) rotate(48deg)}72%,100%{transform:translate(110px,170px) rotate(170deg)}}
.box{animation:box ${cycle}s ease-out infinite}
@keyframes box{0%,23%{transform:none}27%{transform:scale(1.05,.93)}33%{transform:scale(.98,1.03)}40%,100%{transform:none}}
.lamp{animation:lamp ${cycle / 4}s steps(1) infinite}
@keyframes lamp{50%{opacity:.25}}`;
	const box =
		T(-32, -106, 0.9, photo(1, 0, 1), -14) +
		T(30, -108, 0.9, photo(1, 0, 2), 12) +
		T(-2, -112, 0.9, photo(1, 0, 0), 3) +
		P(RR(-70, -96, 140, 96, 8), metal, { s: 28, z: 0.4, k: 0.24 }) +
		F(RR(-52, -78, 104, 18, 6), [0.42, 0.03, 262]) +
		F(RR(-49, -75, 98, 12, 4), C.coral) +
		T(48, -20, 1, F(E(0, 0, 6, 6, 8), C.coral), 0, 'lamp') +
		S('M-50 -42H10M-50 -28H10', [0.56, 0.035, 250], 5);
	return stage(
		moving,
		css,
		230,
		[
			[0.94, 0.045, 60],
			[0.95, 0.04, 20]
		],
		T(112, 292, 0.86, networkKeeper(), 0, 'nod') +
			shade(334, 216, 84) +
			T(334, 214, 1, box, 0, 'box') +
			(moving ? T(334, 58, 0.9, photo(1, 0, 1), 0, 'out') : T(414, 74, 0.9, photo(1, 0, 1), 38))
	);
}

/** Deleting a section: its folder goes, and the prints that were in it stay on the table. */
export function unsorting({ moving = false } = {}) {
	reseed(93);
	const cycle = 5;
	const css = `
.nod{animation:nod ${cycle}s ease-in-out infinite}
@keyframes nod{0%,30%,100%{transform:none}44%,80%{transform:translateY(3px) rotate(4deg)}}
.folder{animation:folder ${cycle}s ease-in-out infinite}
@keyframes folder{0%,22%{opacity:1;transform:none}25%,31%{transform:rotate(-5deg)}28%,34%{transform:rotate(5deg)}42%{opacity:1;transform:scale(1.12)}48%,92%{opacity:0;transform:scale(.2)}93%{opacity:0;transform:none}100%{opacity:1;transform:none}}
${[88, 0, -88]
	.map(
		(x, i) => `.stay-${i}{animation:stay-${i} ${cycle}s ease-out infinite}
@keyframes stay-${i}{0%,40%{transform:translate(${x}px,-34px) rotate(${[-12, 0, 12][i]}deg)}56%,92%{transform:none}100%{transform:translate(${x}px,-34px) rotate(${[-12, 0, 12][i]}deg)}}`
	)
	.join('\n')}`;
	const prints = [0, 1, 2]
		.map((i) => T(248 + i * 88, 158, 1.1, photo(1, 0, i), [-5, 3, -3][i], `stay-${i}`))
		.join('');
	const half = (body) => T(336, 128, 1.15, body, 0, 'folder');
	return stage(
		moving,
		css,
		230,
		[
			[0.95, 0.045, 90],
			[0.94, 0.045, 150]
		],
		T(104, 292, 0.86, eventPhotographer({ shooting: true })) +
			table(196, 230) +
			(moving ? half(folderBack(C.sky)) : T(336, 62, 0.8, folderBack(C.sky), -8)) +
			prints +
			(moving ? half(folderFront(C.sky)) : T(336, 62, 0.8, folderFront(C.sky), -8))
	);
}

/** Sections: the event photographer sorts prints into folders. */
export function sorting({ moving = false } = {}) {
	reseed(94);
	const cycle = 4.5;
	const css = `
${nodding(cycle / 3)}
${[0, 1, 2]
	.map((i) => {
		const start = i * 26;
		return `.in-${i}{animation:in-${i} ${cycle}s ease-in infinite}
@keyframes in-${i}{0%,${start}%{transform:translateY(-120px) rotate(${[-18, 14, -12][i]}deg)}${start + 18}%,92%{transform:none}100%{transform:translateY(-120px)}}
.take-${i}{animation:take-${i} ${cycle}s ease-out infinite}
@keyframes take-${i}{0%,${start + 16}%{transform:none}${start + 20}%{transform:translateY(5px)}${start + 27}%,100%{transform:none}}`;
	})
	.join('\n')}`;
	const folders = [C.lime, C.butter, C.coral]
		.map((col, i) =>
			T(
				202 + i * 96,
				94,
				0.76,
				folderBack(col) + T(0, -22, 0.96, photo(1, 0, i), 0, `in-${i}`) + folderFront(col),
				0,
				`take-${i}`
			)
		)
		.join('');
	return stage(
		moving,
		css,
		130,
		[
			[0.93, 0.045, 200],
			[0.95, 0.04, 130]
		],
		T(82, 190, 0.62, eventPhotographer(), 0, 'nod') + folders
	);
}

const label = (col) =>
	S('M0 -44V-14', C.ink, 3) +
	P(
		[
			[0, -24],
			[24, -6],
			[24, 44],
			[-24, 44],
			[-24, -6]
		],
		col,
		{ s: 20 }
	) +
	F(E(0, -9, 5, 5, 8), '#fff') +
	F(RR(-14, 8, 28, 6, 2), C.ink, 0.6) +
	F(RR(-14, 20, 18, 6, 2), C.ink, 0.35);

/** Categories and tags: the web coder hangs up labels. When one is deleted, `falling`, it drops. */
export function labels({ moving = false, falling = false } = {}) {
	reseed(95);
	const cycle = 4;
	const css = `
${nodding(cycle / 2)}
.sway{animation:sway 2.6s ease-in-out infinite}
@keyframes sway{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
.change{animation:change ${cycle}s ${falling ? 'ease-in' : 'ease-out'} infinite}
@keyframes change{${
		falling
			? '0%,24%{opacity:1;transform:none}30%{transform:rotate(18deg)}36%{transform:rotate(12deg)}58%{opacity:1;transform:translate(10px,130px) rotate(60deg)}59%,92%{opacity:0;transform:translate(10px,130px)}93%{opacity:0;transform:none}100%{opacity:1;transform:none}'
			: '0%,8%{transform:scale(0)}22%{transform:scale(1.18) rotate(8deg)}30%{transform:scale(.96) rotate(-6deg)}38%,92%{transform:none}100%{transform:scale(0)}'
	}}`;
	const hang = (x, y, i) =>
		T(x, y, 1, T(0, 44, 1, label([C.teal, C.lime, C.butter][i])), 0, 'sway');
	const one = T(0, 0, 1, T(0, 44, 1, label(C.coral)), !moving && falling ? 24 : 0, 'change');
	return stage(
		moving,
		css,
		130,
		falling
			? [
					[0.94, 0.04, 30],
					[0.95, 0.035, 330]
				]
			: [
					[0.93, 0.045, 300],
					[0.95, 0.04, 200]
				],
		T(82, 158, 0.66, webCoder({ alarmed: falling, nodding: true })) +
			line(16) +
			hang(186, 13, 0) +
			hang(262, 15, 1) +
			T(338, !moving && falling ? 30 : 16, 1, one) +
			hang(414, 14, 2)
	);
}

export const labelFalling = (how) => labels({ ...how, falling: true });

/** An ID card as it hangs from a neck: a face, a line for the name and one for the role. */
const pass = (col, role) =>
	F(RR(-52, -64, 110, 140, 8), '#1c1b22', 0.12) +
	F(RR(-55, -70, 110, 140, 8), '#fff') +
	P(RR(-55, -70, 110, 28, 8), col, { s: 20 }) +
	F(RR(-14, -64, 28, 8, 4), '#fff') +
	F(RR(-30, -34, 60, 52, 6), [0.92, 0.025, 230]) +
	F(E(0, -14, 13, 14, 10), C.skin) +
	F(
		[
			[-24, 18],
			[-16, 4],
			[16, 4],
			[24, 18]
		],
		col
	) +
	F(RR(-36, 26, 72, 8, 3), C.ink, 0.6) +
	role;
const strap = S('M-26 -190L0 -72L26 -190', C.lime, 9);
const star = Array.from({ length: 10 }, (_, i) => {
	const a = (i * Math.PI) / 5 - Math.PI / 2;
	const r = i % 2 ? 6 : 13;
	return [Math.cos(a) * r, Math.sin(a) * r];
});

/** Another role: the network keeper turns someone's ID card over, and it has another colour. */
export function promoting({ moving = false } = {}) {
	reseed(96);
	const cycle = 5;
	const css = `
${nodding(cycle / 2)}
.sway{animation:sway ${cycle}s ease-in-out infinite}
@keyframes sway{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
.before{animation:before ${cycle}s ease-in-out infinite}
@keyframes before{0%,28%{transform:none}35%,93%{transform:scaleX(0)}100%{transform:none}}
.after{animation:after ${cycle}s ease-in-out infinite}
@keyframes after{0%,35%{transform:scaleX(0)}42%,86%{transform:none}93%,100%{transform:scaleX(0)}}
.shine{animation:shine ${cycle}s ease-out infinite}
@keyframes shine{0%,42%{opacity:0;transform:scale(.4)}52%{opacity:1;transform:none}70%,100%{opacity:0;transform:scale(1.25)}}`;
	const before = pass(C.teal, F(RR(-22, 44, 44, 14, 5), C.teal));
	const after = pass(
		C.butter,
		[-26, 0, 26].map((x) => T(x, 52, 0.9, P(star, C.butter, { s: 9 }))).join('')
	);
	const rays = Array.from({ length: 10 }, (_, i) => {
		const a = (i * Math.PI) / 5;
		const at = (r) => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r * 1.1).toFixed(1)}`;
		return `M${at(88)}L${at(104)}`;
	}).join('');
	return stage(
		moving,
		css,
		230,
		[
			[0.92, 0.045, 220],
			[0.95, 0.04, 100]
		],
		T(112, 292, 0.86, networkKeeper(), 0, 'nod') +
			T(336, 132, 1, S(rays, C.butter, 6), 0, 'shine') +
			T(
				336,
				-60,
				1,
				T(
					0,
					192,
					1,
					strap + (moving ? T(0, 0, 1, before, 0, 'before') : '') + T(0, 0, 1, after, 0, 'after')
				),
				0,
				'sway'
			)
	);
}

/** Inviting someone to help with an album: the big-bike rider comes in with a photo for the photographer. */
export function inviting({ moving = false } = {}) {
	reseed(98);
	const cycle = 5;
	const css = `
${nodding(cycle / 2)}
.come{animation:come ${cycle}s ease-in-out infinite}
@keyframes come{0%{transform:translateX(190px)}30%,88%{transform:none}100%{transform:translateX(190px)}}
.add{animation:add ${cycle}s ease-out infinite}
@keyframes add{0%,34%{opacity:0;transform:scale(0)}44%{opacity:1;transform:scale(1.2)}50%,86%{opacity:1;transform:none}92%,100%{opacity:0;transform:scale(0)}}`;
	const plus = F(E(0, 0, 17, 17, 14), C.lime) + S('M-8 0H8M0 -8V8', '#fff', 5);
	return stage(
		moving,
		css,
		130,
		[
			[0.93, 0.045, 150],
			[0.95, 0.04, 80]
		],
		T(112, 158, 0.62, eventPhotographer(), 0, 'nod') +
			T(196, 66, 0.62, photo(1, -8, 0)) +
			T(236, 74, 0.62, photo(1, 6, 1)) +
			T(276, 64, 1, T(0, 0, 0.62, photo(1, -4, 2)) + T(22, -20, 0.8, plus), 0, 'add') +
			T(384, 127, 0.43, bigBikeRider(), 0, 'come')
	);
}

/** Asking to make albums: the web coder watches a filled form go into the tray of the network keeper. */
export function asking({ moving = false } = {}) {
	reseed(99);
	const cycle = 4.5;
	const css = `
${nodding(cycle / 2)}
.send{animation:send ${cycle}s ease-in-out infinite}
@keyframes send{0%,12%{opacity:1;transform:translate(-104px,-6px) rotate(-8deg)}34%{transform:translate(-34px,-24px) rotate(4deg)}50%{opacity:1;transform:none}58%,88%{opacity:1;transform:translateY(12px)}94%{opacity:0;transform:translateY(12px)}95%{opacity:0;transform:translate(-104px,-6px) rotate(-8deg)}100%{opacity:1;transform:translate(-104px,-6px) rotate(-8deg)}}`;
	const form =
		F(RR(-19, -25, 42, 54, 4), '#1c1b22', 0.14) +
		F(RR(-21, -28, 42, 54, 4), '#fff') +
		F(RR(-14, -20, 18, 6, 2), C.teal) +
		[-8, 0, 8].map((y) => F(RR(-14, y, 28, 4, 1.5), C.ink, 0.35)).join('') +
		F(RR(4, 15, 11, 6, 2), C.lime);
	return stage(
		moving,
		css,
		130,
		[
			[0.93, 0.045, 270],
			[0.95, 0.04, 200]
		],
		T(92, 158, 0.62, webCoder({ nodding: true })) +
			T(394, 158, 0.62, networkKeeper(), 0, 'nod') +
			P(RR(214, 82, 92, 16, 4), [0.58, 0.06, 55], { s: 20 }) +
			T(260, 66, 1, form, 0, 'send') +
			P(RR(206, 92, 108, 24, 5), [0.72, 0.08, 62], { s: 24 }) +
			F(RR(246, 99, 28, 7, 3), '#fff', 0.7)
	);
}

/** Suspending an account: a padlock closes over its ID card. Lifting it, `open`, is the other way. */
export function locking({ moving = false, open = false } = {}) {
	reseed(97);
	const cycle = 4.5;
	const up = 'translateY(-20px)';
	const [before, after] = open ? ['none', up] : [up, 'none'];
	const css = `
.nod{animation:nod ${cycle}s ease-in-out infinite}
@keyframes nod{0%,30%,100%{transform:none}42%,80%{transform:translateY(${open ? -4 : 4}px) rotate(${open ? -2 : 3}deg)}}
.shackle{animation:shackle ${cycle}s ease-in infinite}
@keyframes shackle{0%,30%{transform:${before}}38%,92%{transform:${after}}100%{transform:${before}}}
.lock{animation:lock ${cycle}s ease-out infinite}
@keyframes lock{0%,37%{transform:none}40%{transform:scale(1.1,.92)}45%{transform:scale(.97,1.04)}50%,100%{transform:none}}
.grey{animation:grey ${cycle}s linear infinite}
@keyframes grey{0%,36%{opacity:${open ? 0.62 : 0}}46%,92%{opacity:${open ? 0 : 0.62}}100%{opacity:${open ? 0.62 : 0}}}`;
	const card = pass(C.teal, F(RR(-22, 44, 44, 14, 5), C.teal));
	const grey = `<g class="grey"${moving ? '' : ` opacity="${open ? 0 : 0.62}"`}>${F(RR(-55, -70, 110, 140, 8), [0.6, 0.012, 265])}</g>`;
	const lock =
		T(
			0,
			!moving && open ? -20 : 0,
			1,
			S('M-20 4V-20C-20 -48 20 -48 20 -20V4', [0.56, 0.035, 250], 11),
			0,
			'shackle'
		) +
		P(RR(-36, 0, 72, 58, 9), open ? C.lime : C.butter, { s: 22, z: 0.5 }) +
		F(E(0, 24, 8, 8, 9), C.ink) +
		F(
			[
				[-4, 26],
				[4, 26],
				[6, 44],
				[-6, 44]
			],
			C.ink
		);
	return stage(
		moving,
		css,
		230,
		open
			? [
					[0.93, 0.05, 150],
					[0.96, 0.04, 100]
				]
			: [
					[0.9, 0.03, 260],
					[0.93, 0.03, 320]
				],
		T(112, 292, 0.86, networkKeeper(), 0, 'nod') +
			T(330, 124, 1.1, strap + card + grey, 5) +
			T(388, 150, 1, lock, 0, 'lock')
	);
}

export const unlocking = (how) => locking({ ...how, open: true });

/** Refusing an appeal: the event photographer looks on while a letter gets a cross on it. */
export function refusing({ moving = false } = {}) {
	reseed(98);
	const cycle = 4;
	const css = `
.nod{animation:nod ${cycle}s ease-in-out infinite}
@keyframes nod{0%,34%,100%{transform:none}44%,86%{transform:translateY(4px) rotate(4deg)}}
.wave{transform:rotate(-10deg)}
.stamp{animation:stamp ${cycle}s ease-in infinite}
@keyframes stamp{0%,12%{transform:translate(50px,-130px) rotate(18deg)}34%,40%{transform:none}58%,100%{transform:translate(50px,-130px) rotate(18deg)}}
.mark{animation:mark ${cycle}s steps(1) infinite}
@keyframes mark{0%{opacity:0}35%,94%{opacity:1}100%{opacity:0}}
.letter{animation:letter ${cycle}s ease-out infinite}
@keyframes letter{0%,33%{transform:none}36%{transform:scale(1.04,.95)}42%,100%{transform:none}}`;
	const letter =
		F(RR(-84, -50, 174, 112, 6), '#1c1b22', 0.12) +
		P(RR(-88, -56, 176, 112, 6), [0.95, 0.025, 85], { s: 40, z: 0.2, k: 0.12 }) +
		S('M-84 -52L0 14L84 -52', [0.8, 0.04, 75], 4) +
		F(RR(-70, 28, 52, 6, 2), C.grey) +
		F(RR(-70, 40, 34, 6, 2), C.grey);
	const mark = T(34, 18, 1, S('M-22 -22L22 22M22 -22L-22 22', C.coral, 11), -8, 'mark');
	const stamp =
		P(RR(-34, -14, 68, 16, 4), C.dark, { s: 16 }) +
		P(
			[
				[-26, -14],
				[-12, -34],
				[-12, -62],
				[12, -62],
				[12, -34],
				[26, -14]
			],
			[0.62, 0.09, 50],
			{ s: 16 }
		) +
		P(E(0, -72, 21, 17, 10), [0.62, 0.09, 50], { s: 14 });
	return stage(
		moving,
		css,
		230,
		[
			[0.94, 0.035, 40],
			[0.94, 0.035, 340]
		],
		T(104, 292, 0.86, eventPhotographer({ farewell: true })) +
			T(318, 142, 1.05, letter + mark, -4, 'letter') +
			(moving ? T(354, 160, 1.05, stamp, 0, 'stamp') : T(420, 70, 1.05, stamp, 18))
	);
}

/** Disconnecting a storage: the network keeper pulls its cable, and what is in it stays inside. */
export function disconnecting({ moving = false } = {}) {
	reseed(99);
	const cycle = 5;
	const css = `
.try{animation:try ${cycle}s ease-in-out infinite}
@keyframes try{0%,26%,96%,100%{transform:translate(-16px,0)}34%{transform:translate(8px,-4px)}42%,90%{transform:none}}
.puzzled{animation:puzzled ${cycle}s ease-in-out infinite}
@keyframes puzzled{0%,26%,100%{transform:none}34%{transform:translateY(3px) rotate(3deg)}44%,90%{transform:rotate(2deg)}}
.blink{animation:blink ${cycle}s linear infinite}
@keyframes blink{0%,54%,60%,100%{transform:none}57%{transform:scaleY(.1)}}
.on{animation:on ${cycle}s steps(1) infinite}
@keyframes on{0%{opacity:1}34%{opacity:0}96%{opacity:1}}
.rest{animation:rest 3s ease-in-out infinite}
@keyframes rest{50%{transform:translateY(-3px)}}`;
	const box =
		P(RR(-82, -134, 164, 134, 10), metal, { s: 32, z: 0.4, k: 0.24 }) +
		F(RR(-66, -116, 132, 84, 6), [0.42, 0.03, 262]) +
		T(
			0,
			0,
			1,
			[0, 1, 2].map((i) => T(-40 + i * 40, -74, 0.58, photo(1, 0, i), [-5, 3, -3][i])).join(''),
			0,
			'rest'
		) +
		F(
			[
				[-50, -112],
				[-28, -112],
				[-50, -36],
				[-62, -36],
				[-62, -70]
			],
			'#fff',
			0.14
		) +
		F(E(58, -16, 6, 6, 8), [0.5, 0.03, 250]) +
		(moving ? T(58, -16, 1, F(E(0, 0, 6, 6, 8), C.lime), 0, 'on') : '') +
		S('M-62 -16H10', [0.56, 0.035, 250], 5);
	return stage(
		moving,
		css,
		230,
		[
			[0.92, 0.045, 230],
			[0.95, 0.035, 180]
		],
		T(104, 292, 0.86, networkKeeper({ unplugged: true })) +
			S('M-20 287H-10', C.lime, 7) +
			// The other end of the cable.
			S('M206 285C260 285 250 206 312 206', C.lime, 6) +
			shade(376, 218, 92) +
			T(376, 216, 1, box)
	);
}

/** A name: a pencil writes it on a tag, beside the event photographer. */
export function naming({ moving = false } = {}) {
	reseed(100);
	const cycle = 4;
	const css = `
${nodding(cycle / 2)}
.ink{stroke-dasharray:240;animation:ink ${cycle}s linear infinite}
@keyframes ink{0%,8%{stroke-dashoffset:240}52%,92%{stroke-dashoffset:0}100%{stroke-dashoffset:240}}
.pen{animation:pen ${cycle}s linear infinite}
@keyframes pen{0%,8%{transform:none}19%{transform:translate(28px,-14px)}30%{transform:translate(58px,2px)}41%{transform:translate(88px,-14px)}52%,60%{transform:translate(122px,0)}80%,100%{transform:none}}`;
	const pen = T(
		0,
		0,
		1,
		F(
			[
				[0, 0],
				[-7, -14],
				[7, -14]
			],
			C.skin
		) +
			F(
				[
					[0, 0],
					[-3, -6],
					[3, -6]
				],
				C.ink
			) +
			P(R(-7, -56, 14, 42), C.butter, { s: 12 }) +
			P(R(-7, -66, 14, 10), C.coral, { s: 9 }),
		32
	);
	return stage(
		moving,
		css,
		130,
		[
			[0.94, 0.045, 80],
			[0.95, 0.04, 20]
		],
		T(82, 190, 0.62, eventPhotographer(), 0, 'nod') +
			F(RR(194, 28, 230, 84, 12), '#1c1b22', 0.12) +
			F(RR(190, 22, 230, 84, 12), '#fff') +
			P(RR(190, 22, 230, 22, 10), C.teal, { s: 20 }) +
			F(E(305, 33, 5, 5, 8), '#fff') +
			`<g class="ink" fill="none">${S('M232 84L246 64L260 88L276 66L290 86L306 68L320 88L338 66L354 84', C.ink, 6).replace('<path', '<path pathLength="240"')}</g>` +
			(moving ? T(232, 84, 1, pen, 0, 'pen') : T(354, 84, 1, pen))
	);
}

/** Cropping a picture: a circle closes in on what matters in a print. */
export function framing({ moving = false } = {}) {
	reseed(101);
	const cycle = 4;
	const css = `
${nodding(cycle / 2)}
.ring{animation:ring ${cycle}s ease-in-out infinite}
@keyframes ring{0%,14%{transform:translate(-34px,8px) scale(1.35)}44%,86%{transform:none}100%{transform:translate(-34px,8px) scale(1.35)}}`;
	const corner = (x, y) => S(`M${x * 46} ${y * 34}V${y * 46}H${x * 34}`, C.ink, 5);
	return stage(
		moving,
		css,
		130,
		[
			[0.93, 0.045, 160],
			[0.95, 0.04, 220]
		],
		T(82, 158, 0.66, webCoder(), 0, 'nod') +
			F(RR(222, 12, 176, 112, 6), '#1c1b22', 0.12) +
			F(RR(218, 8, 176, 112, 6), '#fff') +
			F(R(226, 16, 160, 96), [0.88, 0.08, 220]) +
			F(E(250, 36, 11, 11, 10), C.butter) +
			P(
				[
					[226, 112],
					[226, 88],
					[262, 58],
					[306, 112]
				],
				C.limeD,
				{ s: 22 }
			) +
			P(
				[
					[270, 112],
					[330, 84],
					[386, 96],
					[386, 112]
				],
				C.lime,
				{ s: 22 }
			) +
			T(
				326,
				66,
				0.4,
				F(E(0, 4, 44, 44, 12), C.skin2) +
					eye(-16, 4) +
					eye(16, 4) +
					P(RR(-46, -46, 92, 30, 12), C.hairK, { s: 20 })
			) +
			T(
				326,
				66,
				0.84,
				S(
					'M0 -38C21 -38 38 -21 38 0C38 21 21 38 0 38C-21 38 -38 21 -38 0C-38 -21 -21 -38 0 -38Z',
					C.lime,
					6
				) + [-1, 1].map((x) => [-1, 1].map((y) => corner(x, y)).join('')).join(''),
				0,
				'ring'
			)
	);
}

/** Searching by face: a frame looks at the prints one by one and stops at the web coder's own. */
export function seeking({ moving = false } = {}) {
	reseed(131);
	const cycle = 5;
	const css = `
${nodding(cycle)}
.frame{animation:frame ${cycle}s ease-in-out infinite}
@keyframes frame{0%,16%{transform:translate(-224px,6px)}24%,38%{transform:translate(-112px,-6px)}48%,92%{transform:none}100%{transform:translate(-224px,6px)}}
.found{animation:found ${cycle}s ease-out infinite}
@keyframes found{0%,50%{transform:scale(0)}57%{transform:scale(1.25)}62%,90%{transform:none}96%,100%{transform:scale(0)}}`;
	const print = (x, y, r, sky, hair, shirt, { long, headphones } = {}) =>
		T(
			x,
			y,
			0.92,
			F(RR(-42, -48, 92, 104, 6), '#1c1b22', 0.12) +
				F(RR(-46, -52, 92, 104, 6), '#fff') +
				F(R(-39, -45, 78, 78), sky) +
				(long ? P(RR(-25, -26, 50, 54, 14), hair, { s: 20 }) : '') +
				P(RR(-30, 20, 60, 13, 5), shirt, { s: 18 }) +
				F(E(0, 0, 20, 21, 12), C.skin2) +
				eye(-7, 2, 0.5) +
				eye(7, 2, 0.5) +
				P(RR(-21, -24, 42, 15, 7), hair, { s: 14 }) +
				(headphones
					? S('M-22 0C-26 -34 26 -34 22 0', C.ink, 3.5) +
						[-22, 22].map((x) => F(E(x, 4, 5, 8, 8), C.limeD)).join('')
					: ''),
			r
		);
	const corner = (x, y) => S(`M${x * 34} ${y * 20}V${y * 34}H${x * 20}`, C.limeD, 6);
	return stage(
		moving,
		css,
		130,
		[
			[0.93, 0.045, 160],
			[0.95, 0.04, 220]
		],
		print(206, 68, -5, [0.9, 0.07, 70], C.coral, C.sky, { long: true }) +
			print(309, 62, 4, [0.88, 0.08, 220], C.butter, C.coral) +
			print(412, 67, -3, [0.93, 0.06, 90], C.hairC, [0.56, 0.12, 305], { headphones: true }) +
			T(
				412,
				62,
				0.92,
				[-1, 1].map((x) => [-1, 1].map((y) => corner(x, y)).join('')).join(''),
				-3,
				'frame'
			) +
			T(447, 27, 0.55, P(heart, C.coral, { s: 15 }), 8, 'found') +
			T(82, 158, 0.66, webCoder(), 0, 'nod')
	);
}

/** Downloading in parts: prints hop into boxes. */
export function packing({ moving = false } = {}) {
	reseed(102);
	const cycle = 4.5;
	const card = [0.72, 0.075, 68];
	const css = `
${nodding(cycle / 3)}
${[0, 1, 2]
	.map((i) => {
		const start = i * 24;
		return `.in-${i}{animation:in-${i} ${cycle}s ease-in infinite}
@keyframes in-${i}{0%,${start}%{transform:translateY(-110px) rotate(${[-20, 16, -14][i]}deg)}${start + 18}%,100%{transform:translateY(64px)}}
.box-${i}{animation:box-${i} ${cycle}s ease-out infinite}
@keyframes box-${i}{0%,${start + 13}%{transform:none}${start + 17}%{transform:scale(1.06,.92)}${start + 23}%,100%{transform:none}}`;
	})
	.join('\n')}`;
	const boxes = [0, 1, 2]
		.map((i) => {
			const inside = moving
				? T(0, -30, 0.78, photo(1, 0, i), 0, `in-${i}`)
				: T(0, [-54, -34, -48][i], 0.78, photo(1, 0, i), [-8, 6, -4][i]);
			return T(
				210 + i * 100,
				120,
				1,
				F(
					[
						[-40, -50],
						[40, -50],
						[34, -40],
						[-34, -40]
					],
					[0.5, 0.06, 60]
				) +
					`<clipPath id="box-${i}"><path d="M-60 -200H60V-20H-60Z"/></clipPath><g clip-path="url(#box-${i})">${inside}</g>` +
					P(R(-40, -50 + 6, 80, 44), card, { s: 22, z: 0.3 }) +
					F(R(-7, -44, 14, 44), C.lime) +
					F(RR(-24, -20, 48, 5, 2), C.ink, 0.25),
				0,
				`box-${i}`
			);
		})
		.join('');
	return stage(
		moving,
		css,
		130,
		[
			[0.93, 0.045, 230],
			[0.95, 0.04, 290]
		],
		T(82, 190, 0.62, networkKeeper(), 0, 'nod') + shade(310, 121, 150) + boxes
	);
}

/** Keyboard shortcuts: keys go down one after another while the web coder types. */
export function pressing({ moving = false } = {}) {
	reseed(103);
	const cycle = 3;
	const css = `
${nodding(1.2)}
.blink{animation:blink 3.7s linear infinite}
@keyframes blink{0%,47%,53%,100%{transform:none}50%{transform:scaleY(.1)}}
.tap-left,.tap-right{animation:tap .34s ease-in-out infinite}
.tap-right{animation-duration:.42s}
@keyframes tap{50%{transform:translateY(-4px)}}
.key{animation:key ${cycle}s ease-in-out infinite}
.key-1{animation-delay:${-cycle * 0.66}s}.key-2{animation-delay:${-cycle * 0.33}s}
@keyframes key{0%,8%,26%,100%{transform:none}14%,20%{transform:translateY(9px)}}`;
	const signs = [
		S('M-13 8L0 -10L13 8', C.ink, 6),
		F(E(0, 0, 9, 9, 10), C.ink),
		S('M-14 0H14M4 -10L14 0L4 10', C.ink, 6)
	];
	const keys = signs
		.map((sign, i) =>
			T(
				206 + i * 86,
				72,
				0.92,
				P(RR(-39, -28, 78, 66, 11), [0.6, 0.02, 265], { s: 24, z: 0.3 }) +
					`<g class="key${i ? ` key-${i}` : ''}">${P(RR(-39, -40, 78, 64, 11), [C.lime, C.white, C.butter][i], { s: 26, z: 0.3, k: 0.14 })}${T(0, -9, 1, sign)}</g>`
			)
		)
		.join('');
	return stage(
		moving,
		css,
		130,
		[
			[0.92, 0.045, 280],
			[0.95, 0.04, 340]
		],
		T(82, 148, 0.62, webCoder({ typing: true })) + keys
	);
}

/** Taking an account off: two cards on one chain come apart, and the event photographer waves. */
export function unlinking({ moving = false } = {}) {
	reseed(104);
	const cycle = 4.5;
	const css = `
.wave{animation:wave 1.1s ease-in-out infinite}
@keyframes wave{0%,100%{transform:rotate(-10deg)}50%{transform:rotate(12deg)}}
.one{animation:one ${cycle}s ease-in-out infinite}
@keyframes one{0%,22%,100%{transform:translateX(26px)}28%{transform:translateX(30px)}36%,90%{transform:none}}
.two{animation:two ${cycle}s ease-in-out infinite}
@keyframes two{0%,22%,100%{transform:translateX(-26px)}28%{transform:translateX(-30px)}36%{transform:translateX(5px) rotate(4deg)}46%,90%{transform:none}}
.spark{animation:spark ${cycle}s ease-out infinite}
@keyframes spark{0%,29%{opacity:0;transform:scale(.4)}37%{opacity:1;transform:none}56%,100%{opacity:0;transform:scale(1.25)}}`;
	const card = (col, inside) =>
		F(RR(-41, -47, 90, 104, 12), '#1c1b22', 0.12) +
		P(RR(-45, -52, 90, 104, 12), col, { s: 28, z: 0.3 }) +
		F(RR(-34, -41, 68, 62, 7), '#fff') +
		inside +
		F(RR(-26, 31, 52, 8, 4), '#fff', 0.9);
	const link = S('M-20 -13H20C37 -13 37 13 20 13H-20C-37 13 -37 -13 -20 -13Z', metal, 9);
	const person =
		F(E(0, -18, 14, 15, 10), C.skin) +
		F(
			[
				[-26, 21],
				[-17, 2],
				[17, 2],
				[26, 21]
			],
			C.teal
		);
	const sparks = [-60, -90, -120, 60, 90, 120]
		.map((angle) => {
			const at = (r) =>
				[Math.cos, Math.sin].map((f) => (f((angle * Math.PI) / 180) * r).toFixed(1)).join(' ');
			return `M${at(30)}L${at(46)}`;
		})
		.join('');
	return stage(
		moving,
		css,
		230,
		[
			[0.94, 0.045, 80],
			[0.94, 0.04, 20]
		],
		T(94, 292, 0.86, eventPhotographer({ farewell: true })) +
			T(232, 112, 0.92, T(58, 0, 1, link) + card(C.teal, person), 0, 'one') +
			T(
				428,
				112,
				0.92,
				T(-58, 0, 1, link) + card(C.butter, T(0, -10, 0.6, photo(1, 0, 0))),
				0,
				'two'
			) +
			(moving ? T(330, 112, 1, S(sparks, C.coral, 5), 0, 'spark') : '')
	);
}

/** Deleting a passkey: one key drops off the ring, and the web coder is startled. */
export function unkeying({ moving = false } = {}) {
	reseed(105);
	const cycle = 4.5;
	const css = `
${nodding(cycle / 2)}
.sway{animation:sway 2.8s ease-in-out infinite}
@keyframes sway{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
.key{animation:key ${cycle}s ease-in infinite}
@keyframes key{0%,24%{opacity:1;transform:none}30%{transform:rotate(-14deg)}36%{transform:rotate(-6deg)}58%{opacity:1;transform:translate(26px,190px) rotate(-70deg)}59%,92%{opacity:0;transform:translate(26px,190px)}93%{opacity:0;transform:none}100%{opacity:1;transform:none}}`;
	// Hangs from the hole in its head.
	const key = (col) =>
		P(
			[
				[-7, 40],
				[7, 40],
				[7, 74],
				[20, 74],
				[20, 84],
				[7, 84],
				[7, 92],
				[16, 92],
				[16, 102],
				[7, 102],
				[0, 110],
				[-7, 102]
			],
			col,
			{ s: 16, z: 0.3 }
		) +
		P(E(0, 20, 27, 27, 10), col, { s: 18, z: 0.4 }) +
		F(E(0, 9, 8, 8, 10), [0.95, 0.03, 260]);
	const ring = S(
		'M0 -40C22 -40 40 -22 40 0C40 22 22 40 0 40C-22 40 -40 22 -40 0C-40 -22 -22 -40 0 -40Z',
		metal,
		7
	);
	return stage(
		moving,
		css,
		230,
		[
			[0.93, 0.04, 260],
			[0.95, 0.04, 330]
		],
		T(112, 270, 0.86, webCoder({ alarmed: true, nodding: true })) +
			T(
				330,
				0,
				1,
				S('M0 -10V26', C.lime, 9) +
					T(0, 64, 1, ring) +
					T(-26, 85, 1, key(C.teal), 24) +
					T(27, 84, 1, key(C.coral), -24),
				0,
				'sway'
			) +
			T(330, moving ? 96 : 112, 1, T(0, 0, 1, key(C.butter), moving ? 0 : -10), 0, 'key')
	);
}

/** Logging devices out: the network keeper watches a computer and a phone go dark. */
export function loggingOut({ moving = false } = {}) {
	reseed(106);
	const cycle = 5;
	const css = `
${nodding(cycle / 2)}
${[0, 1]
	.map((i) => {
		const start = 24 + i * 18;
		return `.off-${i}{animation:off-${i} ${cycle}s linear infinite}
@keyframes off-${i}{0%,${start}%{opacity:0}${start + 4}%,94%{opacity:1}100%{opacity:0}}
.out-${i}{animation:out-${i} ${cycle}s ease-out infinite}
@keyframes out-${i}{0%,${start}%{transform:translateX(-16px)}${start + 12}%,100%{transform:none}}`;
	})
	.join('\n')}`;
	const person = (col) =>
		F(E(0, -10, 13, 14, 10), C.skin) +
		F(
			[
				[-25, 26],
				[-16, 9],
				[16, 9],
				[25, 26]
			],
			col
		);
	const door =
		S('M2 -20H-20V20H2', C.white, 6) + T(0, 0, 1, S('M-6 0H24M14 -10L24 0L14 10', C.lime, 6));
	const off = (i, x, y, w, h, size) =>
		`<g${moving ? ` class="off-${i}"` : i ? ' opacity="0"' : ''}>${F(RR(x, y, w, h, 5), [0.33, 0.03, 275])}${T(x + w / 2, y + h / 2, size, T(0, 0, 1, door, 0, `out-${i}`))}</g>`;
	const computer =
		P(R(-13, -40, 26, 32), [0.62, 0.02, 265], { s: 18 }) +
		P(RR(-44, -12, 88, 12, 4), metal, { s: 22 }) +
		P(RR(-86, -150, 172, 116, 9), [0.5, 0.03, 262], { s: 36, z: 0.3 }) +
		F(RR(-77, -141, 154, 98, 5), [0.92, 0.06, 215]) +
		T(0, -94, 1.15, person(C.teal)) +
		off(0, -77, -141, 154, 98, 1.1);
	const phone =
		P(RR(-33, -112, 66, 112, 10), [0.42, 0.03, 280], { s: 24, z: 0.3 }) +
		F(RR(-27, -103, 54, 90, 5), [0.93, 0.07, 95]) +
		T(0, -60, 0.8, person(C.coral)) +
		off(1, -27, -103, 54, 90, 0.8);
	return stage(
		moving,
		css,
		230,
		[
			[0.93, 0.04, 200],
			[0.95, 0.04, 280]
		],
		T(104, 292, 0.86, networkKeeper(), 0, 'nod') +
			table(196, 230) +
			shade(296, 206, 74) +
			T(296, 206, 1, computer) +
			shade(430, 212, 36) +
			T(430, 212, 1, phone)
	);
}
