// The pictures inside the sample albums. They are drawn on this computer the first time they are
// needed and stay out of git, because there are hundreds of them.
import { existsSync, mkdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { chromium } from 'playwright';
import { readBlur } from '../scripts/read-blur';
import { drawPicture } from './draw-picture.mjs';

/** What each album shows. The numbers are colours. */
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
	'freshy-football-2026': 'field',
	'freshy-night-2026': 'stage:190:310',
	'wai-khru-2026': 'flowers',
	'acoustic-afternoon': 'stage:45:20',
	'club-fair-2026': 'campus',
	'kids-code-camp': 'desk:35',
	'orientation-2026': 'hall:220',
	'band-audition-2026': 'stage:260:215',
	'sunrise-run-2026': 'run',
	'songkran-2026': 'splash',
	'graduates-portrait-day': 'grad:200',
	'old-town-photo-walk': 'town'
};
export type PictureSet = keyof typeof scenes;

/** Real albums mix these shapes too. */
const shapes = [
	[1200, 800],
	[800, 1200],
	[1200, 800],
	[1200, 900],
	[1200, 800],
	[960, 1200],
	[1200, 675],
	[1200, 800],
	[900, 1200],
	[1200, 1200],
	[1200, 800]
];
export const picturesPerSet = 24;
const folder = 'samples/pictures';

export function picture(set: PictureSet, index: number) {
	const [width, height] = shapes[index % shapes.length];
	const name = `${folder}/${set}/${index}`;
	return {
		width,
		height,
		full: `${name}.jpg`,
		thumb: `${name}.webp`,
		size: statSync(`${name}.jpg`).size,
		thumbSize: statSync(`${name}.webp`).size
	};
}

const blurs = new Map<string, Promise<string>>();
/** A few pixels of a picture. Many photos share one, so each is read only once. */
export function blurOf(path: string) {
	const made = blurs.get(path) ?? readBlur(path);
	blurs.set(path, made);
	return made;
}

/** Draws the sets that are not there yet. Takes about a minute the first time. */
export async function drawPictures() {
	const missing = Object.entries(scenes).filter(([set]) => !existsSync(`${folder}/${set}`));
	if (!missing.length) return;
	console.log('Drawing the sample pictures. This happens once.');
	const workers = Math.min(missing.length, Math.max(1, Math.floor(availableParallelism() / 2)));
	await Promise.all(Array.from({ length: workers }, () => drawNext(missing)));
}

/** Takes sets off the list until it is empty. Each worker has its own browser, to use every core. */
async function drawNext(sets: [string, string][]) {
	const browser = await chromium.launch();
	try {
		const page = await browser.newPage();
		for (let next = sets.shift(); next; next = sets.shift()) {
			const [set, scene] = next;
			// Under its own name only when it is complete, so that a stop halfway leaves no gaps.
			const unfinished = `${folder}/.${set}`;
			rmSync(unfinished, { recursive: true, force: true });
			mkdirSync(unfinished, { recursive: true });
			const seed = Object.keys(scenes).indexOf(set);
			for (let index = 0; index < picturesPerSet; index++) {
				const [width, height] = shapes[index % shapes.length];
				const input: Parameters<typeof drawPicture>[0] = [scene, seed, index, width, height, 600];
				const [full, thumb] = await page.evaluate(drawPicture, input);
				writeFileSync(`${unfinished}/${index}.jpg`, full, 'base64');
				writeFileSync(`${unfinished}/${index}.webp`, thumb, 'base64');
			}
			renameSync(unfinished, `${folder}/${set}`);
		}
	} finally {
		await browser.close();
	}
}
