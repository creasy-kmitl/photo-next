import { colors } from './tiles.js';

/** The same numbers for the same seed, so that a moment always looks the same. */
function random(seed: number) {
	let state = (seed * 2654435761) >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const rise = 0.9;
const glow = 2.2;

/** A tile that is lit: its column, its row, its colour and how bright it is, from 0 to 1. */
export type Light = (column: number, row: number, color: string, bright: number) => void;

type Sky = {
	columns: number;
	rows: number;
	/** Seconds from one rocket to the next, and how many go up together. */
	every: number;
	together?: number;
	/** How far a burst reaches, in tiles. */
	reach: number;
};

const onRay = (x: number, y: number, far: boolean) => {
	const [a, b] = [Math.abs(x), Math.abs(y)];
	return !a || !b || a === b || (far && (Math.abs(a - 2 * b) < 0.6 || Math.abs(b - 2 * a) < 0.6));
};

/** Lights the tiles of every firework in the sky, `seconds` after the first rocket went up. */
export function fireworks(seconds: number, sky: Sky, light: Light) {
	const { columns, rows, every, together = 1, reach } = sky;
	const first = Math.max(0, Math.floor((seconds - rise - glow) / every) - 1);
	for (let start = first; start * every <= seconds; start++)
		for (let n = 0; n < together; n++) {
			const next = random(start * 7 + n * 131 + 6);
			const age = seconds - (start + next() * 0.8) * every - rise;
			const column = Math.floor(next() * columns);
			const row = Math.floor((0.06 + next() * 0.8) * rows);
			const outer = colors[Math.floor(next() * colors.length)];
			const inner = colors[Math.floor(next() * colors.length)];
			const size = reach * (0.7 + next() * 0.5);
			if (age < -rise || age > glow) continue;
			if (age < 0) {
				const head = Math.round(row + (rows - row) * (age / rise) ** 2);
				for (let i = 0; i < 3; i++) light(column, head + i, outer, 0.9 - i * 0.3);
				continue;
			}
			const front = size * (1 - Math.exp(-age * 3.2));
			for (let y = -Math.ceil(size); y <= size; y++)
				for (let x = -Math.ceil(size); x <= size; x++) {
					const far = Math.hypot(x, y);
					if (far > size + 0.4 || far > front + 0.8 || !onRay(x, y, far > size * 0.55)) continue;
					const bright = (1 - Math.abs(far - front) / (size * 0.55)) * (1 - age / glow);
					if (bright > 0.05) light(column + x, row + y, far < size * 0.45 ? inner : outer, bright);
				}
		}
}
