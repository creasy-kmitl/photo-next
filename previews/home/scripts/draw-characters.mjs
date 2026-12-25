// Draws the four low-poly characters into src/art. Run it again after changing scripts/art.
import { mkdirSync, writeFileSync } from 'node:fs';
import {
	bigBikeRider,
	cup,
	eventPhotographer,
	laptop,
	networkKeeper,
	webCoder
} from './art/cast.mjs';
import { P, R, RR, T, reseed } from './art/poly.mjs';
import { lost, story } from './art/scenes.mjs';

const out = new URL('../src/art/', import.meta.url);

// The pictures are shown through <img>, so their motion has to live inside the file.
const motion =
	'<style>@media(prefers-reduced-motion:no-preference){.float{animation:f 5s ease-in-out infinite alternate}@keyframes f{to{transform:translateY(-9px)}}.led{animation:b 2.4s steps(2) infinite}.l1{animation-delay:-.7s}.l2{animation-delay:-1.3s}.l3{animation-delay:-1.9s}@keyframes b{0%,70%{opacity:1}85%,100%{opacity:.35}}}</style>';

/** All four side by side, with the feet on the bottom edge so they can stand on something. */
function crew() {
	reseed(5);
	const wood = [0.6, 0.08, 56];
	const desk =
		T(0, -62, 1, webCoder()) +
		P(RR(-108, -64, 222, 14, 3), [0.68, 0.09, 60], { s: 26 }) +
		T(0, -64, 0.9, laptop()) +
		T(84, -64, 0.85, cup()) +
		P(R(-96, -50, 12, 50), wood, { s: 12 }) +
		P(R(90, -50, 12, 50), wood, { s: 12 });
	const people =
		T(176, 352, 1, bigBikeRider()) +
		T(420, 352, 1, eventPhotographer()) +
		T(584, 352, 1, networkKeeper()) +
		T(826, 352, 1, desk);
	return `<svg viewBox="0 0 944 360" xmlns="http://www.w3.org/2000/svg">${people}</svg>`;
}

const pictures = {
	crew: crew(),
	unplugged: lost(),
	'story-day': story(false),
	'story-night': story(true)
};

mkdirSync(out, { recursive: true });
for (const [name, svg] of Object.entries(pictures)) {
	// The page gives each picture its own text, in the language being shown.
	const plain = svg.replace(/ role="img" aria-label="[^"]*"/, '');
	const [, width, height] = plain.match(/viewBox="0 0 (\d+) (\d+)"/);
	const sized = plain.replace('<svg ', `<svg width="${width}" height="${height}" `);
	const moving = /class="(float|led)/.test(sized) ? sized.replace('>', `>${motion}`) : sized;
	writeFileSync(new URL(`${name}.svg`, out), moving);
	console.log(`${name}.svg ${Math.round(moving.length / 1024)} KB`);
}
