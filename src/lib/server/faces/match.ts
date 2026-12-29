import type { AlbumFaces } from './pack';

type Direction = Float32Array;

function toDirection(vector: ArrayLike<number>): Direction {
	let square = 0;
	for (let i = 0; i < vector.length; i++) square += vector[i] ** 2;
	const length = Math.sqrt(square) || 1;
	return Float32Array.from(vector, (value) => value / length);
}

/** 1 for the same direction, around 0 for two faces that have nothing in common. */
function likeness(a: Direction, b: Direction) {
	let sum = 0;
	for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
	return sum;
}

/**
 * How alike two faces have to be. Measured with 787 photos of a real event, see `docs/development.md`.
 * `sure`: surely the same person. `same`: enough once their other photos are known too.
 */
export const alike = { sure: 0.6, same: 0.58 };
/** More photos of a person than this make the second look no better. */
const mostSure = 40;

/**
 * The photos with this person in each of these albums. Looks twice: the second time for the mean of
 * the face and of those that are surely the same, which also finds them from the side or laughing.
 */
export function findPerson(vector: Int8Array, albums: AlbumFaces[]): string[][] {
	const photos = albums.flatMap((faces, album) =>
		[...faces].map(([id, list]) => ({
			id,
			album,
			faces: list.map((face) => toDirection(face.vector))
		}))
	);
	/** Nobody is twice in one photo, so only the face that is most alike counts. */
	const look = (wanted: Direction, least: number) =>
		photos.flatMap(({ id, album, faces }) => {
			let best: { face: Direction; like: number } | undefined;
			for (const face of faces) {
				const like = likeness(wanted, face);
				if (like >= (best?.like ?? least)) best = { face, like };
			}
			return best ? { id, album, ...best } : [];
		});

	const wanted = toDirection(vector);
	const mean = Float32Array.from(wanted);
	const sure = look(wanted, alike.sure).sort((a, b) => b.like - a.like);
	for (const { face } of sure.slice(0, mostSure)) face.forEach((value, i) => (mean[i] += value));

	const found: string[][] = albums.map(() => []);
	for (const { id, album } of look(toDirection(mean), alike.same)) found[album].push(id);
	return found;
}
