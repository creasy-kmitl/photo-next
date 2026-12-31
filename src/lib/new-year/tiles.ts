// The album wall: a grid of round tiles, like the albums on the home page, that works as a screen.

/** Fireworks and the year borrow the colours of the logo, and the green of the buttons. */
export const colors = ['#ff6467', '#fdc700', '#05df72', '#00d5be', '#51a2ff', '#9ae600'];

const small = [
	'01110 11011 11011 11011 11011 11011 01110',
	'00110 01110 00110 00110 00110 00110 01111',
	'11110 00011 00011 01110 11000 11000 11111',
	'11110 00011 00011 01110 00011 00011 11110',
	'11011 11011 11011 11111 00011 00011 00011',
	'11111 11000 11000 11110 00011 00011 11110',
	'01110 11000 11000 11110 11011 11011 01110',
	'11111 00011 00011 00110 00110 01100 01100',
	'01110 11011 11011 01110 11011 11011 01110',
	'01110 11011 11011 01111 00011 00011 01110'
].map((digit) => digit.split(' ').map((row) => row.split('').map((tile) => tile === '1')));

/** Twice as many tiles, with the corners rounded off: the old Scale2x way of enlarging pixels. */
const large = small.map((digit) => {
	const at = (x: number, y: number) => digit[y]?.[x] ?? false;
	return digit.flatMap((row, y) => {
		const rows: boolean[][] = [[], []];
		row.forEach((tile, x) => {
			const [up, right, down, left] = [at(x, y - 1), at(x + 1, y), at(x, y + 1), at(x - 1, y)];
			rows[0].push(
				left === up && left !== down && up !== right ? up : tile,
				up === right && up !== left && right !== down ? right : tile
			);
			rows[1].push(
				down === left && down !== right && left !== up ? left : tile,
				right === down && right !== up && down !== left ? down : tile
			);
		});
		return rows;
	});
});

export type Wall = {
	phone: boolean;
	/** The side of a tile, with the gap around it. */
	cell: number;
	columns: number;
	rows: number;
	left: number;
	top: number;
	/** The middle of the text, in tiles from the top. */
	middle: number;
};
/** The height of the name and the button below the digits on a phone, in pixels. */
const controls = 72;
export function wallFor(width: number, height: number): Wall {
	const phone = width < height;
	// Room for two digits, above each other on a phone, and for the four of the year.
	const cell = phone
		? Math.min(width / 11.6, (height - controls) / 31)
		: Math.min(width / 25, height / 17);
	// Odd, so that the middle of the screen is the middle of a tile.
	const odd = (length: number) => Math.ceil(length / cell / 2) * 2 + 1;
	const [columns, rows] = [odd(width), odd(height)];
	const top = (height - rows * cell) / 2;
	return {
		phone,
		cell,
		columns,
		rows,
		left: (width - columns * cell) / 2,
		top,
		middle: ((height - (phone ? controls : 0)) / 2 - top) / cell
	};
}

/** The tiles that write a text: the number of each tile, and which digit it belongs to. */
export type Writing = {
	tiles: Map<number, number>;
	/** Left, top, width and height of the text in pixels. */
	box: [number, number, number, number];
};
export function write(wall: Wall, lines: string[], big: boolean): Writing {
	const digits = big ? large : small;
	const [wide, high, gap] = big ? [10, 14, 2] : [5, 7, 1];
	const width = lines[0].length * (wide + gap) - gap;
	const height = lines.length * (high + gap) - gap;
	const left = Math.round((wall.columns - width) / 2);
	const top = Math.round(wall.middle - height / 2);
	const tiles = new Map<number, number>();
	let place = 0;
	lines.forEach((line, l) => {
		line.split('').forEach((digit, d) => {
			digits[Number(digit)].forEach((row, y) =>
				row.forEach((on, x) => {
					if (!on) return;
					const column = left + d * (wide + gap) + x;
					tiles.set((top + l * (high + gap) + y) * wall.columns + column, place);
				})
			);
			place++;
		});
	});
	const { cell } = wall;
	return {
		tiles,
		box: [wall.left + left * cell, wall.top + top * cell, width * cell, height * cell]
	};
}

/** Adds a tile to a path. `turn`: how much of its front shows, from 0 to 1. */
export function addTile(path: Path2D, wall: Wall, tile: number, turn = 1, size = 1) {
	const side = wall.cell * 0.89 * size;
	const width = side * turn;
	if (width < 0.5) return;
	const x = wall.left + ((tile % wall.columns) + 0.5) * wall.cell - width / 2;
	const y = wall.top + (Math.floor(tile / wall.columns) + 0.5) * wall.cell - side / 2;
	path.roundRect(x, y, width, side, Math.min(width / 2, side * 0.27));
}

/** From 0 to 1, slow at both ends. */
export const smooth = (part: number) => {
	const p = Math.min(1, Math.max(0, part));
	return p * p * (3 - 2 * p);
};
