// Draws the character pictures in src/lib/assets, src/error.html and docs/pictures. Run it again after changing scripts/art.
import { readFileSync, writeFileSync } from 'node:fs';
import {
	asking,
	brokenLaptop,
	building,
	crew,
	disconnecting,
	farewell,
	framing,
	inviting,
	keepsake,
	labelFalling,
	labels,
	leaving,
	lightsOut,
	liking,
	locking,
	loggingOut,
	lost,
	nameless,
	naming,
	overfull,
	packing,
	pressing,
	promoting,
	refusing,
	riding,
	seeking,
	shooting,
	shredding,
	sorting,
	spoiledPrint,
	undoing,
	unkeying,
	unlinking,
	unlocking,
	unsorting,
	welcome,
	wrongTurn
} from './art/scenes.mjs';

const assets = new URL('../src/lib/assets/', import.meta.url);

writeFileSync(new URL('crew.svg', assets), crew());
writeFileSync(new URL('broken-laptop.svg', assets), brokenLaptop());
writeFileSync(new URL('../docs/pictures/welcome.svg', import.meta.url), welcome());
// The still ones are for people who ask their device for less motion.
for (const [name, draw] of Object.entries({
	asking,
	building,
	disconnecting,
	farewell,
	framing,
	inviting,
	keepsake,
	'label-falling': labelFalling,
	labels,
	leaving,
	liking,
	'lights-out': lightsOut,
	locking,
	'logging-out': loggingOut,
	nameless,
	naming,
	overfull,
	packing,
	pressing,
	promoting,
	refusing,
	riding,
	seeking,
	shooting,
	shredding,
	sorting,
	undoing,
	unkeying,
	unlinking,
	unlocking,
	unplugged: lost,
	unsorting,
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
