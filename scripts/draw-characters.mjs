// Draws the character pictures in src/lib/assets. Run it again after changing scripts/art.
import { writeFileSync } from 'node:fs';
import { crew, lost } from './art/scenes.mjs';

const assets = new URL('../src/lib/assets/', import.meta.url);

writeFileSync(new URL('unplugged.svg', assets), lost());
writeFileSync(new URL('crew.svg', assets), crew());
