// Draws the sample pictures, so the preview holds no photo of a real person.
// Run: node previews/home/scripts/draw-photos.mjs
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const out = new URL('../public/photos/', import.meta.url);
const scenes = {
	'winter-market-2026': 'market',
	'music-in-the-park-8': 'stage:285:200',
	'color-sports-2026': 'field:215',
	'loy-krathong-2026': 'lantern',
	'graduation-2026': 'hall',
	'graduation-rehearsal-2026': 'grad:28',
	'hack-night-2026': 'desk:200',
	'rooftop-sessions-3': 'stage:20:330',
	'freshy-basketball-final': 'court',
	'freshy-night-2026': 'stage:190:310',
	'wai-khru-2026': 'flowers',
	'kids-code-camp': 'desk:35',
	'open-house-2026': 'campus',
	'orientation-2026': 'hall:220',
	'sunrise-run-2026': 'run',
	'songkran-2026': 'splash',
	'graduates-portrait-day': 'grad:200',
	'old-town-photo-walk': 'town',
	'acoustic-afternoon': 'stage:45:20',
	'band-audition-2026': 'stage:260:215',
	'club-fair-2026': 'campus',
	'valentine-market-2026': 'market',
	'freshy-football-2026': 'field',
	'one-day-web-workshop': 'desk:200'
};

function draw([scene, seed, shot, W, H]) {
	const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
	const x = c.getContext('2d');
	x.scale(W / 900, H / 600);
	let s = seed * 7919 + shot * 104729 + 13;
	const r = (a = 1, b = 0) => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return b + (s / 2 ** 32) * (a - b);
	};
	const [kind, h1 = 210, h2 = 300] = scene.split(':').map((v, i) => (i ? +v : v));
	const hsl = (h, sat, l, a = 1) => `hsl(${h} ${sat}% ${l}% / ${a})`;
	const blur = (n) => (x.filter = n ? `blur(${(n * W) / 900}px)` : 'none');
	const sky = (...stops) => {
		const g = x.createLinearGradient(0, 0, 0, 600);
		stops.forEach((q, i) => g.addColorStop(i / (stops.length - 1), q));
		x.fillStyle = g;
		x.fillRect(-900, -600, 2700, 1800);
	};
	const rect = (a, b, w, h, f) => {
		x.fillStyle = f;
		x.fillRect(a, b, w, h);
	};
	const dot = (a, b, q, f) => {
		x.fillStyle = f;
		x.beginPath();
		x.arc(a, b, q, 0, 7);
		x.fill();
	};
	const glow = (a, b, q, h, l = 65, al = 0.8, sat = 95) => {
		const g = x.createRadialGradient(a, b, 0, a, b, q);
		g.addColorStop(0, hsl(h, sat, l, al));
		g.addColorStop(1, hsl(h, sat, l, 0));
		x.globalCompositeOperation = 'screen';
		dot(a, b, q, g);
		x.globalCompositeOperation = 'source-over';
	};
	// A standing person seen from behind; k is the head radius.
	const person = (a, b, k, body, head = '#1d1512', o = {}) => {
		x.fillStyle = body;
		x.beginPath();
		x.moveTo(a - k * 2, b + k * 9);
		x.bezierCurveTo(a - k * 2.3, b + k * 2, a - k * 1.6, b + k * 1.5, a, b + k * 1.2);
		x.bezierCurveTo(a + k * 1.6, b + k * 1.5, a + k * 2.3, b + k * 2, a + k * 2, b + k * 9);
		x.fill();
		if (o.legs) {
			rect(a - k * 1.3, b + k * 8.5, k * 1.1, k * 6, o.legs);
			rect(a + k * 0.2, b + k * 8.5, k * 1.1, k * 6, o.legs);
		}
		dot(a, b, k, head);
		if (o.arms) {
			x.strokeStyle = body;
			x.lineWidth = k * 0.8;
			x.lineCap = 'round';
			x.beginPath();
			x.moveTo(a - k * 1.6, b + k * 2.4);
			x.lineTo(a - k * 2.4, b - k * 2 - r(k));
			x.moveTo(a + k * 1.6, b + k * 2.4);
			x.lineTo(a + k * 2.3, b - k * 2.4 - r(k));
			x.stroke();
		}
		if (o.cap) {
			x.fillStyle = '#111';
			x.beginPath();
			x.moveTo(a - k * 1.9, b - k * 0.7);
			x.lineTo(a, b - k * 1.6);
			x.lineTo(a + k * 1.9, b - k * 0.7);
			x.lineTo(a, b + k * 0.1);
			x.fill();
			x.strokeStyle = '#e0a92e';
			x.lineWidth = k * 0.16;
			x.beginPath();
			x.moveTo(a, b - k * 0.8);
			x.lineTo(a + k * 1.5, b - k * 0.5);
			x.lineTo(a + k * 1.5, b + k * 0.9);
			x.stroke();
		}
	};
	const crowd = (y, k, n, f, o = {}) => {
		for (let i = 0; i < n; i++)
			person(
				((i + r()) * 900) / n,
				y + r(k * 1.4),
				k * r(1.15, 0.85),
				f(i),
				undefined,
				typeof o === 'function' ? o(i) : o
			);
	};
	// Shots 1 to 3 look closer at part of the same place.
	const z = [1, 1.5, 1.25, 1.9][shot];
	const fx = [450, 250, 650, 480][shot];
	const fy = [300, 330, 360, 300][shot];
	x.translate(450, 300);
	x.scale(z, z);
	x.translate(-fx, -fy);

	({
		stage() {
			sky(hsl(h1, 60, 7), hsl(h2, 60, 16), hsl(h1, 50, 5));
			blur(7);
			for (let i = 0; i < 9; i++) {
				const a = 60 + i * 98,
					t = a + r(260, -260),
					h = i % 2 ? h1 : h2;
				const g = x.createLinearGradient(a, 40, t, 480);
				g.addColorStop(0, hsl(h, 95, 72, 0.75));
				g.addColorStop(1, hsl(h, 95, 55, 0));
				x.fillStyle = g;
				x.beginPath();
				x.moveTo(a - 5, 40);
				x.lineTo(t - 70, 480);
				x.lineTo(t + 70, 480);
				x.lineTo(a + 5, 40);
				x.fill();
			}
			blur(0);
			rect(-200, 28, 1300, 9, '#0c0c10');
			for (let i = 0; i < 9; i++) {
				dot(60 + i * 98, 42, 7, '#fff');
				glow(60 + i * 98, 42, 46, i % 2 ? h1 : h2, 80);
			}
			glow(450, 330, 330, h2, 60, 0.6);
			rect(-200, 412, 1300, 22, '#0a090e');
			[
				[270, 12],
				[450, 14],
				[640, 12]
			].forEach(([a, k]) => {
				person(a, 278, k, '#0b0a10', '#0b0a10', { legs: '#0b0a10' });
				x.strokeStyle = '#0b0a10';
				x.lineWidth = 9;
				x.beginPath();
				x.moveTo(a - 38, 352);
				x.lineTo(a + 46, 320);
				x.stroke();
			});
			rect(520, 350, 60, 62, '#0b0a10');
			dot(550, 372, 25, hsl(h2, 40, 24));
			blur(1);
			crowd(
				450,
				22,
				17,
				() => '#08070c',
				() => (r() > 0.55 ? { arms: 1 } : {})
			);
			blur(5);
			crowd(
				530,
				42,
				8,
				() => '#040407',
				() => (r() > 0.6 ? { arms: 1 } : {})
			);
		},
		market() {
			sky('#0f1730', '#2b2b52', '#5b3a4b');
			blur(12);
			for (let i = 0; i < 26; i++) glow(r(900), r(420, 180), r(48, 18), r(48, 18), 62, 0.8);
			blur(2);
			for (let i = 0; i < 5; i++) {
				const a = -20 + i * 195;
				rect(a + 8, 290, 160, 170, '#6a3b22');
				glow(a + 88, 345, 130, 36, 68, 0.95);
				for (let j = 0; j < 8; j++) {
					rect(
						a + j * 22,
						236,
						22,
						50,
						j % 2 ? '#f5e7d2' : ['#c8402f', '#2f7f74', '#d08a22'][i % 3]
					);
					dot(
						a + 11 + j * 22,
						286,
						11,
						j % 2 ? '#f5e7d2' : ['#c8402f', '#2f7f74', '#d08a22'][i % 3]
					);
				}
				rect(a + 2, 404, 172, 60, '#3a2118');
				for (let j = 0; j < 9; j++) dot(a + 18 + j * 17, 399, 9, hsl(r(60, 5), 75, 55));
			}
			blur(0);
			[90, 150].forEach((y0, q) => {
				x.strokeStyle = '#18182a';
				x.lineWidth = 2;
				for (let i = 0; i < 40; i++) {
					const a = i * 24,
						y = y0 + Math.sin((i / 40) * 9 + q * 2) * 26 + q * 16;
					dot(a, y, 4, '#fff3cf');
					glow(a, y, 26, 42, 72, 0.85);
				}
			});
			rect(-300, 462, 1500, 400, '#2a2029');
			glow(450, 480, 420, 32, 50, 0.4);
			blur(1.5);
			crowd(372, 19, 11, () => hsl(r(360), 28, r(30, 14)));
			blur(5);
			crowd(500, 42, 4, () => hsl(r(260, 200), 25, 11));
		},
		field() {
			sky('#4f9be0', '#bfe0f5', '#e9f3ee');
			blur(5);
			for (let i = 0; i < 9; i++) dot(r(900), r(150, 60), r(60, 25), '#ffffffb0');
			for (let i = 0; i < 26; i++) dot(i * 38, 268 + r(20), 40, hsl(r(130, 100), 35, r(34, 24)));
			blur(1);
			rect(-300, 262, 1500, 74, '#c9ccd0');
			for (let j = 0; j < 3; j++)
				for (let i = 0; i < 70; i++)
					dot(
						i * 13 + r(6),
						276 + j * 20,
						6,
						hsl([2, 48, 215, 140][Math.floor((i / 70) * 4)], 75, r(60, 45))
					);
			blur(0);
			for (let i = 0; i < 9; i++)
				rect(-300, 336 + i * i * 5, 1500, 200, i % 2 ? '#4c9a3f' : '#5bab49');
			x.strokeStyle = '#ffffffd0';
			x.lineWidth = 5;
			x.beginPath();
			x.moveTo(-100, 420);
			x.lineTo(1000, 395);
			x.stroke();
			x.beginPath();
			x.ellipse(450, 470, 230, 60, 0, 0, 7);
			x.stroke();
			[
				[170, 350, 13, 2],
				[330, 372, 15, 215],
				[480, 345, 13, 2],
				[610, 385, 17, 215],
				[770, 356, 14, 2]
			].forEach(([a, b, k, h]) => {
				x.fillStyle = '#1f4d1f60';
				x.beginPath();
				x.ellipse(a + 20, b + k * 14.5, k * 3, k * 0.7, 0, 0, 7);
				x.fill();
				person(a, b, k, hsl(h, 78, 48), '#2a1a12', { legs: '#e8c4a4', arms: r() > 0.5 });
			});
			dot(540, 560, 15, '#fff');
			dot(543, 557, 5, '#222');
		},
		court() {
			sky('#1b2230', '#38445a', '#4b566b');
			blur(3);
			for (let j = 0; j < 7; j++)
				for (let i = 0; i < 48; i++)
					dot(i * 20 + r(8), 130 + j * 27, 9, hsl(r(360), 30, r(52, 22)));
			for (let i = 0; i < 6; i++) {
				rect(60 + i * 150, 30, 80, 12, '#fff');
				glow(100 + i * 150, 36, 90, 210, 88, 0.7, 30);
			}
			blur(0);
			rect(-300, 325, 1500, 600, '#c98a4b');
			for (let i = 0; i < 60; i++) rect(-300, 325 + i * 9, 1500, 1, '#a86c3455');
			x.strokeStyle = '#fff';
			x.lineWidth = 5;
			x.beginPath();
			x.moveTo(560, 330);
			x.lineTo(430, 640);
			x.moveTo(-100, 372);
			x.lineTo(1000, 372);
			x.stroke();
			rect(690, 60, 150, 100, '#f7f7f7');
			x.strokeStyle = '#d5402b';
			x.strokeRect(738, 92, 54, 44);
			x.lineWidth = 7;
			x.beginPath();
			x.ellipse(765, 164, 34, 9, 0, 0, 7);
			x.stroke();
			x.strokeStyle = '#ffffffaa';
			x.lineWidth = 2;
			for (let i = 0; i < 7; i++) {
				x.beginPath();
				x.moveTo(733 + i * 11, 168);
				x.lineTo(744 + i * 7, 218);
				x.stroke();
			}
			rect(842, 120, 14, 330, '#23314c');
			[
				[250, 335, 16, 215],
				[410, 300, 17, 28],
				[560, 330, 16, 215],
				[660, 250, 17, 28]
			].forEach(([a, b, k, h]) =>
				person(a, b, k, hsl(h, 85, 50), '#24170f', { legs: hsl(h, 60, 30), arms: 1 })
			);
			dot(655, 172, 19, '#d8702a');
			x.strokeStyle = '#5a2a10';
			x.beginPath();
			x.arc(655, 172, 19, 0, 7);
			x.moveTo(636, 172);
			x.lineTo(674, 172);
			x.stroke();
		},
		lantern() {
			sky('#0c1230', '#25285c', '#141a3c');
			blur(6);
			for (let i = 0; i < 20; i++) dot(i * 50, 285, 40, '#0a0f1f');
			blur(1);
			dot(700, 95, 34, '#fbf3d5');
			glow(700, 95, 170, 48, 75, 0.5);
			for (let i = 0; i < 16; i++) {
				const k = r(14, 5),
					a = r(900),
					b = r(250, 20);
				x.fillStyle = hsl(32, 95, 68);
				x.fillRect(a - k * 0.7, b - k, k * 1.4, k * 2);
				glow(a, b, k * 5, 30, 60, 0.8);
			}
			blur(0);
			rect(-300, 300, 1500, 700, '#101a3b');
			for (let i = 0; i < 90; i++)
				rect(r(900), 302 + r(300), r(90, 20), 2, hsl(r(50, 25), 80, 65, r(0.35, 0.05)));
			for (let i = 0; i < 17; i++) {
				const b = 330 + i * 15,
					k = 7 + i * 2.1,
					a = r(880, 20);
				glow(a, b + k, k * 6, 34, 58, 0.55);
				for (let j = 0; j < 9; j++) {
					const q = (j / 9) * 6.3;
					x.fillStyle = hsl(j % 2 ? 330 : 105, 55, j % 2 ? 68 : 38);
					x.beginPath();
					x.ellipse(a + Math.cos(q) * k, b + Math.sin(q) * k * 0.35, k * 0.6, k * 0.38, q, 0, 7);
					x.fill();
				}
				rect(a - 1.5, b - k * 1.5, 3, k * 1.4, '#f7e6b0');
				dot(a, b - k * 1.6, k * 0.24, '#fff4c2');
				glow(a, b - k * 1.6, k * 2.4, 42, 72, 1);
			}
		},
		hall() {
			const h = kind === 'hall' && h1 === 220 ? 220 : 14;
			sky(hsl(h, 32, 16), hsl(h, 38, 30), hsl(h, 32, 14));
			for (let i = 0; i < 24; i++) rect(i * 40 - 20, -100, 20, 440, hsl(h, 55, 24, 0.6));
			blur(4);
			for (let i = 0; i < 5; i++) glow(110 + i * 170, 40, 190, 42, 78, 0.6);
			blur(0);
			rect(250, 110, 400, 185, hsl(h, 20, 92));
			rect(264, 124, 372, 157, h === 220 ? '#2c5fb8' : '#7a1f2b');
			dot(450, 185, 32, '#f0d89a');
			rect(365, 235, 170, 10, '#f4ead0');
			rect(400, 254, 100, 6, '#f4ead0aa');
			rect(-300, 330, 1500, 34, '#4a2c1c');
			for (let i = 0; i < 26; i++) {
				dot(i * 36, 336, 14, hsl(i % 3 ? 110 : 340, 45, i % 3 ? 32 : 72));
			}
			person(705, 232, 13, '#1c1c24', '#24170f');
			rect(676, 268, 58, 66, '#6a4227');
			for (let j = 0; j < 5; j++) {
				blur(j > 3 ? 4 : 0.6);
				crowd(
					385 + j * 44,
					13 + j * 6,
					21 - j * 3,
					() => (h === 220 ? hsl(210, 20, r(95, 84)) : '#17141c'),
					h === 220 ? {} : { cap: 1 }
				);
			}
		},
		grad() {
			const warm = h1 < 100;
			sky(warm ? '#6f8fc4' : '#5aa6e6', warm ? '#f3c48f' : '#cfe8f7', '#f7e3c0');
			blur(3);
			if (warm) glow(620, 250, 330, 38, 78, 0.95);
			rect(120, 170, 420, 190, warm ? '#c08a6a' : '#e9e4da');
			rect(270, 120, 120, 240, warm ? '#ad7759' : '#dcd5c8');
			for (let i = 0; i < 12; i++) rect(138 + i * 34, 200, 15, 130, warm ? '#7d5349' : '#7fa0b8');
			for (let i = 0; i < 20; i++) dot(i * 50, 352, 38, hsl(100, 30, r(34, 22)));
			blur(0);
			rect(-300, 372, 1500, 700, warm ? '#87883f' : '#69a84c');
			crowd(
				300,
				19,
				9,
				() => '#17151d',
				(i) => ({ cap: 1, arms: i % 2, legs: '#0d0c12' })
			);
			for (let i = 0; i < 8; i++) {
				x.save();
				x.translate(r(850, 50), r(220, 60));
				x.rotate(r(1.2, -1.2));
				x.fillStyle = '#14131a';
				x.beginPath();
				x.moveTo(-28, 0);
				x.lineTo(0, -13);
				x.lineTo(28, 0);
				x.lineTo(0, 13);
				x.fill();
				x.strokeStyle = '#e0a92e';
				x.lineWidth = 3;
				x.beginPath();
				x.moveTo(0, 0);
				x.lineTo(22, 24);
				x.stroke();
				x.restore();
			}
			blur(5);
			for (let i = 0; i < 12; i++)
				dot(r(900), 590 + r(20), r(42, 24), hsl([340, 48, 100][i % 3], 70, 66));
		},
		desk() {
			const warm = h1 < 100;
			sky(warm ? '#e8d9bf' : '#0e1424', warm ? '#d9c19b' : '#1c2740', warm ? '#b78d5c' : '#0d1220');
			blur(7);
			for (let i = 0; i < 14; i++)
				glow(r(900), r(200), r(60, 22), warm ? 45 : [200, 320, 90][i % 3], 70, 0.6);
			if (warm) for (let i = 0; i < 4; i++) rect(60 + i * 215, 40, 150, 170, '#f7fbff');
			for (let j = 0; j < 3; j++) {
				blur([3, 1, 0][j]);
				const y = 270 + j * 105,
					k = 1 + j * 0.42;
				rect(
					-300,
					y + 58 * k,
					1500,
					400,
					warm ? hsl(30, 45, 60 - j * 8) : hsl(222, 28, 14 - j * 3)
				);
				for (let i = 0; i < 5 - j; i++) {
					const a = 90 + i * 225 * (0.8 + j * 0.25) + r(20);
					person(
						a + 10,
						y - 38 * k,
						19 * k,
						warm ? hsl([12, 48, 195, 145][(i + j) % 4], 62, 56) : hsl(r(260, 200), 28, 22),
						'#1b1310'
					);
					rect(a - 44 * k, y, 100 * k, 62 * k, '#2b2f38');
					rect(a - 40 * k, y + 4 * k, 92 * k, 54 * k, warm ? '#cfe6f6' : '#0b1730');
					for (let q = 0; q < 6; q++)
						rect(
							a - 34 * k + (q % 3) * 7,
							y + 10 * k + q * 8 * k,
							r(58, 18) * k,
							3 * k,
							hsl([200, 90, 320, 45][q % 4], 80, warm ? 45 : 65)
						);
					if (!warm) glow(a, y + 10, 130 * k, h1, 55, 0.4);
				}
			}
		},
		flowers() {
			sky('#f3e4c4', '#e6c891', '#8a5b33');
			blur(9);
			for (let i = 0; i < 12; i++) glow(r(900), r(260), r(110, 50), 42, 80, 0.6);
			blur(2);
			crowd(210, 24, 11, () => '#f7f5f0');
			blur(0);
			for (let i = 0; i < 6; i++) {
				const a = 80 + i * 150,
					b = 420 + (i % 2) * 50;
				x.fillStyle = '#c79a3b';
				x.beginPath();
				x.moveTo(a - 74, b);
				x.lineTo(a + 74, b);
				x.lineTo(a + 40, b + 80);
				x.lineTo(a - 40, b + 80);
				x.fill();
				rect(a - 48, b + 80, 96, 12, '#a87b26');
				for (let j = 0; j < 46; j++) {
					const w = r(1);
					dot(
						a + r(62, -62) * (1 - w * 0.75),
						b - w * 125,
						11,
						j % 4 ? hsl(46, 20, r(99, 92)) : hsl(j % 3 ? 42 : 335, 88, 60)
					);
				}
				for (let j = 0; j < 8; j++) {
					x.fillStyle = '#4f7a34';
					x.beginPath();
					x.ellipse(a - 63 + j * 18, b, 14, 7, 0.5, 0, 7);
					x.fill();
				}
				dot(a, b - 134, 15, '#f3a81f');
			}
		},
		campus() {
			sky('#3f93df', '#a9d6f4', '#eef5f5');
			blur(5);
			for (let i = 0; i < 10; i++) dot(r(900), r(170, 60), r(56, 24), '#ffffffc0');
			blur(0);
			rect(90, 130, 560, 250, '#f2efe8');
			for (let j = 0; j < 4; j++) {
				rect(90, 178 + j * 54, 560, 9, '#c9c4b8');
				for (let i = 0; i < 14; i++)
					rect(104 + i * 39, 142 + j * 54, 27, 34, i % 5 ? '#4f86ab' : '#9ec6dc');
			}
			rect(650, 85, 120, 295, '#de7238');
			rect(676, 110, 68, 230, '#f08a4a');
			for (let i = 0; i < 7; i++) dot(i * 160 - 20, 345, 52, hsl(r(130, 95), 38, r(42, 30)));
			rect(-300, 384, 1500, 700, '#d8d2c6');
			for (let i = 0; i < 5; i++) {
				const a = 30 + i * 180;
				x.fillStyle = ['#a7d129', '#2f7fd0', '#f2b632', '#e2574c', '#a7d129'][i];
				x.beginPath();
				x.moveTo(a - 12, 352);
				x.lineTo(a + 70, 300);
				x.lineTo(a + 152, 352);
				x.fill();
				rect(a, 352, 5, 90, '#777');
				rect(a + 136, 352, 5, 90, '#777');
				rect(a + 6, 410, 130, 36, '#fff');
			}
			crowd(
				380,
				14,
				13,
				() => hsl(r(360), 55, r(72, 40)),
				() => ({ legs: '#2c3446' })
			);
			blur(4);
			crowd(500, 36, 4, () => hsl(r(230, 190), 50, 40));
		},
		run() {
			sky('#3a4a86', '#ee8f6a', '#fbd08a');
			glow(450, 300, 330, 38, 80, 1);
			dot(450, 296, 46, '#fff3cf');
			blur(3);
			for (let i = 0; i < 20; i++) {
				const w = 48,
					h = r(150, 40);
				rect(i * 48, 345 - h, w, h + 10, hsl(265, 25, r(40, 30)));
			}
			blur(0);
			rect(-300, 350, 1500, 700, '#54434f');
			x.fillStyle = '#f5dcae';
			[0, 1, 2, 3].forEach((i) => {
				const y = 370 + i * i * 24;
				x.fillRect(446 - i * 3, y, 8 + i * 6, 14 + i * 14);
			});
			crowd(
				330,
				9,
				24,
				() => hsl(r(360), 60, 42),
				() => ({ legs: '#2a2030' })
			);
			crowd(
				352,
				17,
				9,
				() => hsl([12, 80, 190, 330][Math.floor(r(4))], 78, 50),
				(i) => ({ legs: '#2a1c22', arms: i % 3 === 0 })
			);
			blur(1);
			[
				[210, 385, 28, 80],
				[660, 372, 27, 12]
			].forEach(([a, b, k, h]) => {
				person(a, b, k, hsl(h, 80, 50), '#2a1a14', { legs: '#33212a' });
				rect(a - k, b + k * 3.4, k * 2, k * 1.7, '#fff');
			});
		},
		splash() {
			sky('#58aee8', '#c8e8f6', '#f0ead8');
			blur(3);
			for (let i = 0; i < 8; i++)
				rect(i * 125 - 30, 130 + r(60), 118, 260, hsl([35, 12, 50, 180][i % 4], 45, 70));
			for (let i = 0; i < 60; i++) {
				x.fillStyle = hsl([350, 48, 200, 130][i % 4], 80, 60);
				x.beginPath();
				const a = i * 16,
					b = 80 + Math.sin(i / 4) * 16;
				x.moveTo(a, b);
				x.lineTo(a + 13, b);
				x.lineTo(a + 6, b + 24);
				x.fill();
			}
			blur(0);
			rect(-300, 390, 1500, 700, '#a9b3b8');
			crowd(
				320,
				19,
				12,
				() => hsl([350, 48, 200, 130, 290][Math.floor(r(5))], 76, 58),
				(i) => ({ arms: i % 2, legs: '#40506a' })
			);
			for (let q = 0; q < 5; q++) {
				const a = r(850, 50),
					b = r(330, 230),
					d = r() > 0.5 ? 1 : -1;
				for (let i = 0; i < 190; i++) {
					const t = r(1);
					dot(
						a + d * t * 260 + r(40, -40) * t,
						b - Math.sin(t * 2.6) * 110 + r(50, -50) * t,
						r(5.5, 1),
						`hsl(200 80% ${r(100, 88)}% / ${r(0.95, 0.4)})`
					);
				}
			}
			blur(6);
			for (let i = 0; i < 16; i++) dot(r(900), r(600), r(24, 9), '#ffffff70');
		},
		town() {
			sky('#e9c79b', '#f4dfbd', '#efe0c8');
			for (let i = 0; i < 6; i++) {
				const a = i * 158 - 30,
					y = 110 + (i % 2) * 24,
					q = hsl([42, 160, 14, 200, 48, 345][i], 42, 66);
				rect(a, y, 154, 330, q);
				rect(a, y, 154, 14, '#fff5e0');
				for (let j = 0; j < 3; j++) {
					rect(a + 16 + j * 45, y + 46, 32, 76, '#fff5e0');
					rect(a + 20 + j * 45, y + 50, 24, 68, hsl([160, 20, 200, 30, 350, 130][i], 32, 34));
					dot(a + 32 + j * 45, y + 46, 16, '#fff5e0');
				}
				x.fillStyle = i % 2 ? '#a4482e' : '#3f7564';
				x.beginPath();
				x.moveTo(a - 5, y + 190);
				x.lineTo(a + 10, y + 158);
				x.lineTo(a + 144, y + 158);
				x.lineTo(a + 159, y + 190);
				x.fill();
				rect(a + 14, y + 200, 126, 150, '#4b2f22');
				glow(a + 77, y + 235, 80, 38, 66, 0.7);
			}
			rect(-300, 434, 1500, 700, '#9b8b78');
			x.fillStyle = '#00000028';
			x.beginPath();
			x.moveTo(-300, 434);
			x.lineTo(1200, 434);
			x.lineTo(1200, 520);
			x.lineTo(-300, 470);
			x.fill();
			[
				[230, 370, 16, '#d9583b'],
				[300, 376, 15, '#ece5d6'],
				[640, 366, 17, '#35608a']
			].forEach(([a, b, k, f]) => person(a, b, k, f, '#22160f', { legs: '#2e3340' }));
			x.strokeStyle = '#2b221c';
			x.lineWidth = 3;
			[0, 1, 2].forEach((i) => {
				x.beginPath();
				x.moveTo(-100, 40 + i * 15);
				x.quadraticCurveTo(450, 110 + i * 15, 1000, 30 + i * 15);
				x.stroke();
			});
		}
	})[kind]();

	blur(0);
	x.setTransform(1, 0, 0, 1, 0, 0);
	const v = x.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.68);
	v.addColorStop(0, '#0000');
	v.addColorStop(1, '#00000059');
	x.fillStyle = v;
	x.fillRect(0, 0, W, H);
	const d = x.getImageData(0, 0, W, H);
	for (let i = 0; i < d.data.length; i += 4) {
		const n = r(7, -7);
		for (let j = 0; j < 3; j++) d.data[i + j] += n;
	}
	x.putImageData(d, 0, 0);
	return c.toDataURL('image/webp', 0.76).split(',')[1];
}

const browser = await chromium.launch();
const page = await browser.newPage();
await Promise.all(
	Object.entries(scenes).flatMap(([slug, scene], seed) =>
		[0, 1, 2, 3].map(async (shot) => {
			const size = shot ? [480, 320] : [960, 640];
			const data = await page.evaluate(draw, [scene, seed, shot, ...size]);
			writeFileSync(new URL(`${slug}-${shot}.webp`, out), Buffer.from(data, 'base64'));
		})
	)
);
await browser.close();
