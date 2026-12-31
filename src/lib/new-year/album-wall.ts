import { fireworks } from './fireworks.js';
import { addTile, colors, smooth, wallFor, write, type Wall, type Writing } from './tiles.js';
import { newYear, oldYear } from './when.js';

const ink = '#18181b';
const empty = '#f4f4f5';
/** Seconds in which the tiles turn over to the next photo. */
const turning = 0.5;

/** The one for a second. They take turns. */
export const turnOf = <T>(list: T[], second: number): T | undefined => list[second % list.length];

/** The photo for a second, if it is here already. */
const photoFor = (photos: HTMLImageElement[], second: number) => {
	const photo = turnOf(photos, second);
	return photo?.complete && photo.naturalWidth ? photo : undefined;
};

/** Draws the countdown. It keeps what it has worked out for this size of screen. */
export function albumWall(context: CanvasRenderingContext2D, less: boolean) {
	let wall: Wall;
	let size = '';
	let written = new Map<string, Writing>();
	let last = '';

	const writing = (text: string, big = true) => {
		const known = written.get(text);
		if (known) return known;
		const lines = !wall.phone
			? [text]
			: text.length === 4
				? [text.slice(0, 2), text.slice(2)]
				: text.split('');
		const made = write(wall, lines, big);
		written.set(text, made);
		return made;
	};

	/** The photo as it shows through the tiles, or one colour while there is none. */
	function paint(
		path: Path2D,
		{ box: [x, y, w, h] }: Writing,
		second: number,
		photo?: HTMLImageElement
	) {
		context.fillStyle = colors[second % 5];
		if (!photo) return context.fill(path);
		context.save();
		context.clip(path);
		const scale = Math.max(w / photo.naturalWidth, h / photo.naturalHeight);
		const [width, height] = [photo.naturalWidth * scale, photo.naturalHeight * scale];
		context.drawImage(photo, x + (w - width) / 2, y + (h - height) / 2, width, height);
		// Darker, so that a bright photo still stands out from the empty tiles.
		context.fillStyle = 'rgb(24 24 27 / 0.4)';
		context.fillRect(x, y, w, h);
		context.restore();
	}

	function count(second: number, into: number, photos: HTMLImageElement[]) {
		const now = writing(String(second));
		const before = into < turning && second < 60 && !less ? writing(String(second + 1)) : now;
		const [off, old, fresh] = [new Path2D(), new Path2D(), new Path2D()];
		for (let tile = 0; tile < wall.columns * wall.rows; tile++) {
			const [was, is] = [before.tiles.has(tile), now.tiles.has(tile)];
			if (before === now || (!was && !is)) {
				addTile(is ? fresh : off, wall, tile);
				continue;
			}
			const across = (tile % wall.columns) / wall.columns + tile / wall.columns / wall.rows;
			const turned = smooth((into - across * 0.1) / (turning - 0.2));
			const front = turned >= 0.5;
			const path = (front ? is : was) ? (front ? fresh : old) : off;
			addTile(path, wall, tile, Math.abs(1 - 2 * turned));
		}
		context.fillStyle = empty;
		context.fill(off);
		if (before !== now) paint(old, before, second + 1, photoFor(photos, second + 1));
		paint(fresh, now, second, photoFor(photos, second));
	}

	function celebrate(seconds: number) {
		const [before, after] = [writing(oldYear, false), writing(newYear, false)];
		const turned = less ? 1 : smooth((seconds - 0.5) / 0.7);
		const [off, year, digit] = [new Path2D(), new Path2D(), new Path2D()];
		const front = turned >= 0.5;
		const taken = new Set<number>();
		for (let tile = 0; tile < wall.columns * wall.rows; tile++) {
			const place = before.tiles.get(tile) ?? after.tiles.get(tile);
			const turns = place === 3;
			const on = (front ? after : before).tiles.has(tile);
			// With the tiles around it, so that no spark looks like a part of a digit.
			if (on)
				for (const row of [-wall.columns, 0, wall.columns])
					for (const side of [-1, 0, 1]) taken.add(tile + row + side);
			addTile(!on ? off : turns ? digit : year, wall, tile, turns ? Math.abs(1 - 2 * turned) : 1);
		}
		context.fillStyle = empty;
		context.fill(off);
		if (!less) {
			const lit = new Map<number, [string, number]>();
			const sky = {
				columns: wall.columns,
				rows: wall.rows,
				every: 0.45,
				together: wall.phone ? 1 : 2,
				reach: Math.min(wall.columns, wall.rows) * (wall.phone ? 0.5 : 0.42)
			};
			fireworks(seconds - 0.6, sky, (column, row, color, bright) => {
				if (column < 0 || row < 0 || column >= wall.columns || row >= wall.rows) return;
				const tile = row * wall.columns + column;
				if (!taken.has(tile) && bright > (lit.get(tile)?.[1] ?? 0)) lit.set(tile, [color, bright]);
			});
			for (const [tile, [color, bright]] of lit) {
				const path = new Path2D();
				addTile(path, wall, tile, 1, 0.55 + Math.min(0.45, bright * 0.6));
				context.globalAlpha = Math.min(1, bright * 1.5);
				context.fillStyle = color;
				context.fill(path);
			}
			context.globalAlpha = 1;
		}
		context.fillStyle = ink;
		context.fill(year);
		context.fillStyle = '#7ccf00';
		context.fill(digit);
	}

	/** `seconds`: from midnight, so below zero before it. `photos`: also the ones that are still on their way. */
	return (seconds: number, photos: HTMLImageElement[]) => {
		const { canvas } = context;
		const scale = Math.min(2, devicePixelRatio);
		const [width, height] = [canvas.clientWidth, canvas.clientHeight];
		const newSize = `${width} ${height} ${scale}`;
		if (newSize !== size) {
			size = newSize;
			canvas.width = Math.round(width * scale);
			canvas.height = Math.round(height * scale);
			wall = wallFor(width, height);
			written = new Map();
		}
		const second = Math.min(60, Math.ceil(-seconds));
		const into = second + seconds;
		// Between two turns nothing moves, so there is nothing to draw.
		const state = `${size} ${second} ${Boolean(photoFor(photos, second))}`;
		if (seconds < 0 && into > turning && state === last) return;
		last = seconds < 0 && into > turning ? state : '';
		context.setTransform(scale, 0, 0, scale, 0, 0);
		context.fillStyle = '#fff';
		context.fillRect(0, 0, width, height);
		if (seconds < 0) count(second, into, photos);
		else celebrate(seconds);
	};
}
