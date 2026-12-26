// Draws the character pictures in src/lib/assets and src/error.html. Run it again after changing scripts/art.
import { readFileSync, writeFileSync } from 'node:fs';
import { brokenLaptop, building, crew, lost, spoiledPrint, wrongTurn } from './art/scenes.mjs';

const assets = new URL('../src/lib/assets/', import.meta.url);

writeFileSync(new URL('unplugged.svg', assets), lost());
writeFileSync(new URL('crew.svg', assets), crew());
writeFileSync(new URL('wrong-turn.svg', assets), wrongTurn());
writeFileSync(new URL('broken-laptop.svg', assets), brokenLaptop());
// The still one is for people who ask their device for less motion.
writeFileSync(new URL('building.svg', assets), building({ moving: true }));
writeFileSync(new URL('building-still.svg', assets), building());

// The fallback page cannot load files, so it holds its picture itself.
const fallback = new URL('../src/error.html', import.meta.url);
const picture = `data:image/svg+xml;base64,${btoa(spoiledPrint())}`;
writeFileSync(
	fallback,
	readFileSync(fallback, 'utf8').replace(/data:image\/svg\+xml;base64,[^"]*/, picture)
);
