import { likeness, sumOfDirections } from '../../faces/find';
import type { AlbumFaces } from './pack';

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
	type Match = { id: string; album: number; vector: Int8Array; like: number };
	/** Nobody is twice in one photo, so only the face that is most alike counts. */
	function look(wanted: ArrayLike<number>, least: number) {
		// Compared as they are stored. A copy of every face would soon be more than a Worker can hold.
		const matches: Match[] = [];
		for (const [album, photos] of albums.entries())
			for (const [id, faces] of photos) {
				let best: Match | undefined;
				for (const { vector } of faces) {
					const like = likeness(wanted, vector);
					if (like >= (best?.like ?? least)) best = { id, album, vector, like };
				}
				if (best) matches.push(best);
			}
		return matches;
	}

	const sure = look(vector, alike.sure).sort((a, b) => b.like - a.like);
	const mean = sumOfDirections([vector, ...sure.slice(0, mostSure).map(({ vector }) => vector)]);
	const found: string[][] = albums.map(() => []);
	for (const { id, album } of look(mean, alike.same)) found[album].push(id);
	return found;
}
