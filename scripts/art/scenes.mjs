// @ts-nocheck
// The pictures on the site. Name the characters by what they do, never by a person's name.
import { P, E, F, S, R, RR, T, reseed } from './poly.mjs';
import {
	C,
	bigBikeRider,
	eventPhotographer,
	networkKeeper,
	webCoder,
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

/** Another wait: the big-bike rider is on the way, with prints flying out of the bag. */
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
.fly-0,.fly-1{animation:fly 2.4s linear infinite}
.fly-1{animation-delay:-1.2s}
@keyframes fly{0%{opacity:0;transform:translate(90px,34px) scale(.3) rotate(60deg)}20%{opacity:1}75%{opacity:1}100%{opacity:0;transform:translate(-60px,-26px) rotate(-50deg)}}`;
	// Drawn twice, one width apart, so that the second takes over where the first ends.
	const twice = (body, cls) => T(0, 0, 1, body + T(W, 0, 1, body), 0, cls);
	const fade =
		'<linearGradient id="g"><stop stop-color="#000"/><stop offset=".16" stop-color="#fff"/><stop offset=".84" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="520" height="370"><path fill="url(#g)" d="M0 0H520V370H0Z"/></mask>';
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
			T(52, 128, 0.72, photo(1, -14, 2), 0, 'fly-0') +
			T(98, 82, 0.72, photo(1, 10, 0), 0, 'fly-1') +
			T(278, 350, 0.92, bigBikeRider({ riding: true }), 0, 'bob')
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
