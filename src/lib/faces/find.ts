// Finds the faces in a picture and turns each into numbers. Only numbers that were made in the same
// way can be compared, so nothing else may make them. After a change that gives other numbers, raise
// `version` in `src/lib/server/faces/pack.ts`.

/** Four bytes for each pixel, as a canvas gives them. */
export type Pixels = {
	data: Uint8Array | Uint8ClampedArray;
	width: number;
	height: number;
};

/** `points`: x and y of both eyes, the nose and both corners of the mouth. All of it in pixels. */
export type FoundFace = {
	x: number;
	y: number;
	width: number;
	height: number;
	score: number;
	points: number[];
};

/** How the two models are run, which is different in a browser and in Node. */
export type Models = {
	/** YuNet. Takes three planes, whose sides are multiples of 32. */
	find: (planes: Float32Array, width: number, height: number) => Promise<Outputs>;
	/** SFace. Takes three planes of `faceSide` by `faceSide`. */
	describe: (planes: Float32Array) => Promise<Float32Array>;
};
type Outputs = Record<string, Float32Array>;

/** A face as it is kept. Its place is in parts of the picture, from 0 to 1. */
export type Face = {
	x: number;
	y: number;
	width: number;
	height: number;
	/** `vectorLength` whole numbers from -127 to 127. Only their direction means something. */
	vector: Int8Array;
};
export const vectorLength = 128;

/** YuNet misses small faces in a small picture, and very large ones in a large picture. */
export const findSides = [2048, 640];
const leastScore = 0.7;
/** Below this, in a picture of 2048 pixels, everybody looks alike. */
const leastWidth = 24;

/** YuNet was made with blue first. */
export function toPlanes({ data, width, height }: Pixels) {
	const wide = Math.ceil(width / 32) * 32;
	const high = Math.ceil(height / 32) * 32;
	const size = wide * high;
	const planes = new Float32Array(3 * size);
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const from = (y * width + x) * 4;
			const to = y * wide + x;
			planes[to] = data[from + 2];
			planes[to + size] = data[from + 1];
			planes[to + 2 * size] = data[from];
		}
	}
	return { planes, width: wide, height: high };
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** YuNet looks at the picture in three grids, and answers for every cell of each. */
export function readOutputs(outputs: Outputs, width: number): FoundFace[] {
	const faces: FoundFace[] = [];
	for (const cell of [8, 16, 32]) {
		const [isFace, isThere, boxes, points] = ['cls', 'obj', 'bbox', 'kps'].map(
			(name) => outputs[`${name}_${cell}`]
		);
		const columns = width / cell;
		for (let i = 0; i < isFace.length; i++) {
			const score = Math.sqrt(clamp(isFace[i]) * clamp(isThere[i]));
			if (score < leastScore) continue;
			const column = i % columns;
			const row = Math.floor(i / columns);
			const wide = Math.exp(boxes[i * 4 + 2]) * cell;
			const high = Math.exp(boxes[i * 4 + 3]) * cell;
			faces.push({
				x: (column + boxes[i * 4]) * cell - wide / 2,
				y: (row + boxes[i * 4 + 1]) * cell - high / 2,
				width: wide,
				height: high,
				score,
				points: Array.from(
					{ length: 10 },
					(_, k) => (points[i * 10 + k] + (k % 2 ? row : column)) * cell
				)
			});
		}
	}
	return faces;
}

/** How much of two boxes together both of them cover, from 0 to 1. */
function overlap(a: FoundFace, b: FoundFace) {
	const wide = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
	const high = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
	if (wide <= 0 || high <= 0) return 0;
	const both = wide * high;
	return both / (a.width * a.height + b.width * b.height - both);
}

/** One box for each face, the best one. */
export function distinct(faces: FoundFace[]) {
	const kept: FoundFace[] = [];
	for (const face of faces.toSorted((a, b) => b.score - a.score)) {
		if (kept.every((other) => overlap(face, other) < 0.3)) kept.push(face);
	}
	return kept;
}

export const faceSide = 112;
/** Where the five points are in every picture that SFace was trained with. */
const usual = [
	38.2946, 51.6963, 73.5318, 51.5014, 56.0252, 71.7366, 41.5493, 92.3655, 70.7299, 92.2041
];

/** The turn, size and place that bring `usual` onto these points. Never mirrored or skewed. */
export function placement(points: number[]) {
	const middle = (values: number[], axis: number) =>
		values.reduce((sum, value, i) => (i % 2 === axis ? sum + value / 5 : sum), 0);
	const [mx, my, px, py] = [
		middle(usual, 0),
		middle(usual, 1),
		middle(points, 0),
		middle(points, 1)
	];
	let along = 0;
	let across = 0;
	let size = 0;
	for (let i = 0; i < 10; i += 2) {
		const [x, y] = [usual[i] - mx, usual[i + 1] - my];
		const [u, v] = [points[i] - px, points[i + 1] - py];
		along += x * u + y * v;
		across += x * v - y * u;
		size += x * x + y * y;
	}
	const a = along / size;
	const b = across / size;
	return { a, b, x: px - a * mx + b * my, y: py - b * mx - a * my };
}

/** The face alone, upright and always in the same place, with red first. */
export function cutOut({ data, width, height }: Pixels, points: number[]) {
	const { a, b, x: left, y: top } = placement(points);
	// Several looks for each pixel of a large face, or details would be left to chance.
	const looks = Math.max(1, Math.min(8, Math.round(Math.hypot(a, b))));
	const size = faceSide * faceSide;
	const planes = new Float32Array(3 * size);
	for (let i = 0; i < size * looks * looks; i++) {
		const to = Math.floor(i / (looks * looks));
		const look = i % (looks * looks);
		const u = (to % faceSide) + ((look % looks) + 0.5) / looks - 0.5;
		const v = Math.floor(to / faceSide) + (Math.floor(look / looks) + 0.5) / looks - 0.5;
		const x = a * u - b * v + left;
		const y = b * u + a * v + top;
		const column = Math.floor(x);
		const row = Math.floor(y);
		for (let corner = 0; corner < 4; corner++) {
			const [right, below] = [corner & 1, corner >> 1];
			const [cx, cy] = [column + right, row + below];
			// Outside the picture it is black.
			if (cx < 0 || cy < 0 || cx >= width || cy >= height) continue;
			const part =
				(right ? x - column : 1 - x + column) * (below ? y - row : 1 - y + row) * (1 / looks ** 2);
			const from = (cy * width + cx) * 4;
			for (let colour = 0; colour < 3; colour++) {
				planes[to + colour * size] += data[from + colour] * part;
			}
		}
	}
	return planes;
}

/** Small enough to keep, and as good as the numbers it was made from. */
export function toVector(numbers: ArrayLike<number>) {
	const values = Array.from(numbers);
	const largest = Math.max(...values.map(Math.abs)) || 1;
	return Int8Array.from(values, (value) => Math.round((value / largest) * 127));
}

/** Each counts the same, however long it is. */
export function sumOfDirections(vectors: Int8Array[]) {
	const sum = new Float32Array(vectorLength);
	for (const vector of vectors) {
		const length = Math.hypot(...vector) || 1;
		vector.forEach((value, i) => (sum[i] += value / length));
	}
	return sum;
}

/** One for several pictures of the same face, which is better than any of them alone. */
export const meanVector = (vectors: Int8Array[]) => toVector(sumOfDirections(vectors));

/** 1 for the same direction, around 0 for two faces that have nothing in common. */
export function likeness(a: ArrayLike<number>, b: ArrayLike<number>) {
	let both = 0;
	let squareA = 0;
	let squareB = 0;
	for (let i = 0; i < a.length; i++) {
		both += a[i] * b[i];
		squareA += a[i] * a[i];
		squareB += b[i] * b[i];
	}
	return both / (Math.sqrt(squareA * squareB) || 1);
}

/**
 * Every face in a picture, the largest first. `sizes`: the same picture with its longer side at most
 * each of `findSides`. The faces are cut out of the first one.
 */
export async function findFaces(models: Models, sizes: Pixels[]): Promise<Face[]> {
	const [large] = sizes;
	const found: FoundFace[] = [];
	for (const [place, picture] of sizes.entries()) {
		// A small picture has only one size.
		if (place && picture.width === large.width) continue;
		const { planes, width, height } = toPlanes(picture);
		const scale = large.width / picture.width;
		for (const face of readOutputs(await models.find(planes, width, height), width)) {
			found.push({
				score: face.score,
				x: face.x * scale,
				y: face.y * scale,
				width: face.width * scale,
				height: face.height * scale,
				points: face.points.map((value) => value * scale)
			});
		}
	}
	const smallest = (leastWidth * Math.max(large.width, large.height)) / findSides[0];
	const faces: Face[] = [];
	for (const face of distinct(found).sort((a, b) => b.width - a.width)) {
		if (face.width < smallest) continue;
		// Faces at the edge reach beyond the picture.
		const [left, right] = [face.x, face.x + face.width].map((x) => clamp(x / large.width));
		const [top, bottom] = [face.y, face.y + face.height].map((y) => clamp(y / large.height));
		faces.push({
			x: left,
			y: top,
			width: right - left,
			height: bottom - top,
			vector: toVector(await models.describe(cutOut(large, face.points)))
		});
	}
	return faces;
}
