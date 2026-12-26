import { SvelteSet } from 'svelte/reactivity';

/**
 * The photos that people are choosing, by their place in the list. Not by ID, because all of them can
 * be chosen before the page has loaded them.
 */
export class PhotoSelection {
	readonly #chosen = new SvelteSet<number>();
	/** Where the next range starts, and what was chosen before it. */
	#start: number | undefined;
	#before: ReadonlySet<number> = new Set();

	get size() {
		return this.#chosen.size;
	}
	has = (place: number) => this.#chosen.has(place);
	/** In the order of the list. */
	get places() {
		return [...this.#chosen].sort((a, b) => a - b);
	}

	startAt(place: number) {
		this.#start = place;
		this.#before = new Set(this.#chosen);
	}

	toggle(place: number) {
		if (!this.#chosen.delete(place)) this.#chosen.add(place);
		this.startAt(place);
	}

	/** Chooses everything up to this photo. The next call moves this end, so a range can shrink too. `from`: where it starts if nothing has set that yet. */
	extendTo(place: number, from = place) {
		if (this.#start === undefined) this.startAt(from);
		const [first, last] = [this.#start!, place].sort((a, b) => a - b);
		const inRange = (other: number) => other >= first && other <= last;
		for (const other of [...this.#chosen])
			if (!inRange(other) && !this.#before.has(other)) this.#chosen.delete(other);
		for (const other of this.#before) this.#chosen.add(other);
		for (let other = first; other <= last; other++) this.#chosen.add(other);
	}

	all(total: number) {
		for (let place = 0; place < total; place++) this.#chosen.add(place);
		this.#start = undefined;
	}
}
