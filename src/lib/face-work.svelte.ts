import { createApi } from './api';
import { findSides } from './faces/find';
import { readFaces, toBase64 } from './faces/reader';
import { uploads } from './uploads.svelte';

/** How many photos are sent at a time. Saving rewrites the whole album, so not after every one. */
const together = 20;
/** The API takes no more in one photo. The largest come first. */
const mostFaces = 500;

type State = { total: number; done: number; working: boolean; failed: boolean };

/**
 * Finds the faces in the photos of albums that are open for face search, one photo after another.
 * Lives as long as the tab, so people can go on to other pages. Only for the browser.
 */
class FaceWork {
	/** By the ID of the album. */
	#states = $state.raw<Record<string, State>>({});
	#queue: string[] = [];
	/** The running album got more photos since its turn began. */
	#again = false;
	#running?: string;
	/** Photos that could not be read. They are left out until people try again. */
	readonly #broken = new Set<string>();

	constructor() {
		uploads.listen(({ album, photo }) => {
			// Other albums get their turn when someone opens them in the studio.
			if (photo && this.#states[album]) this.start(album);
		});
	}

	of = (album: string): State | undefined => this.#states[album];

	/** Does nothing when no photo is waiting. */
	start(album: string) {
		this.#set(album, {});
		if (this.#running === album) this.#again = true;
		else if (!this.#queue.includes(album)) this.#queue.push(album);
		if (!this.#running) void this.#run();
	}
	retry(album: string) {
		this.#broken.clear();
		this.start(album);
	}
	/** For an album that people turned it off for. */
	forget(album: string) {
		this.#queue = this.#queue.filter((other) => other !== album);
		this.#states = Object.fromEntries(
			Object.entries(this.#states).filter(([other]) => other !== album)
		);
	}

	#set(album: string, state: Partial<State>) {
		const before = this.#states[album] ?? { total: 0, done: 0, working: false, failed: false };
		this.#states = { ...this.#states, [album]: { ...before, ...state } };
	}

	async #run() {
		for (let album = this.#queue.shift(); album; album = this.#queue.shift()) {
			this.#running = album;
			this.#set(album, { failed: false });
			try {
				do {
					this.#again = false;
					await this.#album(album);
				} while (this.#again && this.#states[album]);
			} catch (error) {
				console.error(error);
				if (this.#states[album]) this.#set(album, { failed: true });
			}
			if (this.#states[album]) this.#set(album, { working: false });
			this.#running = undefined;
		}
	}

	async #album(album: string) {
		const { faces } = createApi(location.origin).internal.albums({ album });
		while (this.#states[album]) {
			const { data, error } = await faces.get();
			if (!this.#states[album]) return;
			if (error?.status === 409 || error?.status === 404) return this.forget(album);
			if (!data) throw new Error('The photos could not be listed');
			const { total, waiting } = data;
			let { done } = data;
			this.#set(album, { total, done });
			const next = waiting.filter(({ id }) => !this.#broken.has(id)).slice(0, together);
			if (!next.length) {
				if (waiting.length) this.#set(album, { failed: true });
				return;
			}
			this.#set(album, { working: true });
			const photos: { id: string; faces: (Box & { vector: string })[] }[] = [];
			for (const { id, url } of next) {
				const found = await this.#read(url).catch((error: unknown) => {
					console.error(error);
					this.#broken.add(id);
				});
				if (!this.#states[album]) return;
				if (!found) continue;
				photos.push({ id, faces: found });
				this.#set(album, { done: ++done });
			}
			if (!photos.length) continue;
			const saved = await faces.post({ photos });
			if (saved.error?.status === 409) return this.forget(album);
			if (saved.error) throw new Error('The faces could not be saved');
		}
	}

	async #read(url: string) {
		const answer = await fetch(url);
		if (!answer.ok) throw new Error(`Photo not loaded: ${answer.status}`);
		const faces = await readFaces(await answer.blob(), findSides);
		return faces.slice(0, mostFaces).map(({ x, y, width, height, vector }) => ({
			x,
			y,
			width,
			height,
			vector: toBase64(vector)
		}));
	}
}
type Box = { x: number; y: number; width: number; height: number };

export const faceWork = new FaceWork();
