// Draws the character shown when a search finds nothing. Run it again after changing scripts/art.
import { mkdirSync, writeFileSync } from 'node:fs';
import { lost } from './art/scenes.mjs';

const out = new URL('../src/art/', import.meta.url);

// The picture is decoration beside a written message, so it carries no text of its own.
const svg = lost()
	.replace(/ role="img" aria-label="[^"]*"/, '')
	.replace('<svg ', '<svg width="420" height="330" ');

mkdirSync(out, { recursive: true });
writeFileSync(new URL('unplugged.svg', out), svg);
