// Draws the character pictures in src/lib/assets and src/error.html. Run it again after changing scripts/art.
import { readFileSync, writeFileSync } from 'node:fs';
import {
	brokenLaptop,
	building,
	crew,
	farewell,
	keepsake,
	leaving,
	lightsOut,
	liking,
	lost,
	nameless,
	shooting,
	shredding,
	spoiledPrint,
	wrongTurn
} from './art/scenes.mjs';

const assets = new URL('../src/lib/assets/', import.meta.url);

writeFileSync(new URL('crew.svg', assets), crew());
writeFileSync(new URL('broken-laptop.svg', assets), brokenLaptop());
// The still ones are for people who ask their device for less motion.
for (const [name, draw] of Object.entries({
	building,
	farewell,
	keepsake,
	leaving,
	liking,
	'lights-out': lightsOut,
	nameless,
	shooting,
	shredding,
	unplugged: lost,
	'wrong-turn': wrongTurn
})) {
	writeFileSync(new URL(`${name}.svg`, assets), draw({ moving: true }));
	writeFileSync(new URL(`${name}-still.svg`, assets), draw());
}

// The fallback page cannot load files, so it holds its picture itself.
const fallback = new URL('../src/error.html', import.meta.url);
const picture = `data:image/svg+xml;base64,${btoa(spoiledPrint())}`;
writeFileSync(
	fallback,
	readFileSync(fallback, 'utf8').replace(/data:image\/svg\+xml;base64,[^"]*/, picture)
);
