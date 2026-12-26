/**
 * The places 0 up to `total`, mixed, without an end. Each comes once before any comes again, and
 * never twice in a row.
 */
export function* randomOrder(total: number): Generator<number, never> {
	const places = Array.from({ length: total }, (_, index) => index);
	let before: number | undefined;
	while (true) {
		for (let i = places.length - 1; i > 0; i--) {
			const other = Math.floor(Math.random() * (i + 1));
			[places[i], places[other]] = [places[other], places[i]];
		}
		// The new round must not start with the last one of the round before.
		if (total > 1 && places[0] === before) places.push(places.shift()!);
		yield* places;
		before = places.at(-1);
	}
}
