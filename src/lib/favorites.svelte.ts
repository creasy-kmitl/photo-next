import { SvelteMap } from 'svelte/reactivity';
import type { AlbumPhoto } from './album-photos.svelte';
import { createApi } from './api';

/** The viewer's favorites in one album. Shows a change at once, and takes it back if saving fails. */
export class Favorites {
	/** How many photos in the album are favorites. */
	count = $state(0);
	/** What was pressed since the photos were loaded, by photo ID. */
	readonly #changed = new SvelteMap<string, boolean>();
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- nothing on the page depends on it
	readonly #saving = new Set<string>();

	constructor(count: number) {
		this.count = count;
	}

	has = (photo: AlbumPhoto) => this.#changed.get(photo.id) ?? photo.favorite;

	#show(photo: AlbumPhoto, wanted: boolean) {
		if (this.has(photo) === wanted) return;
		this.#changed.set(photo.id, wanted);
		this.count += wanted ? 1 : -1;
	}

	/** Returns the status of the answer that went wrong, or undefined when all is well. */
	async toggle(photo: AlbumPhoto): Promise<number | undefined> {
		let saved = this.has(photo);
		this.#show(photo, !saved);
		// Pressed again while the last press is being saved. That one goes on until both are the same.
		if (this.#saving.has(photo.id)) return;
		this.#saving.add(photo.id);
		try {
			while (this.has(photo) !== saved) {
				const wanted = !saved;
				const status = await save(photo.id, wanted);
				if (status !== 200) {
					this.#show(photo, saved);
					return status;
				}
				saved = wanted;
			}
		} finally {
			this.#saving.delete(photo.id);
		}
	}

	/** Makes all of these favorites, or none of them. Returns the same as `toggle`. */
	async set(photos: AlbumPhoto[], wanted: boolean) {
		const waiting = photos.filter((photo) => this.has(photo) !== wanted);
		let problem: number | undefined;
		// Each is a request of its own, so only a few at a time.
		const work = async () => {
			while (problem === undefined && waiting.length)
				problem ??= await this.toggle(waiting.shift()!);
		};
		await Promise.all(Array.from({ length: 6 }, work));
		return problem;
	}
}

async function save(photo: string, wanted: boolean) {
	const route = createApi(location.origin).v1.photos({ photo }).favorite;
	try {
		return (await (wanted ? route.put() : route.delete())).status;
	} catch {
		return 0;
	}
}
