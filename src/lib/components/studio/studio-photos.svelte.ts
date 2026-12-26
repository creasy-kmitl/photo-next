import { createApi } from '#lib/api.js';
import type { StudioPhoto, StudioPhotoPage } from './types';

/** Which photos of the album. All of them when both are left out. */
export type StudioFilter = { section?: string; unsorted?: boolean };

const mostPerRequest = 500;
const inOrder = (a: StudioPhoto, b: StudioPhoto) =>
	a.takenAt === b.takenAt ? (a.id < b.id ? -1 : 1) : a.takenAt < b.takenAt ? -1 : 1;

/** The photos of an album while people work on it: some arrive, move to a section or go away. */
export class StudioPhotos {
	/** The ones that are here, from the first one on. */
	shown = $state.raw<StudioPhoto[]>([]);
	total = $state(0);
	failed = $state(false);

	readonly #album: string;
	readonly #filter: StudioFilter;
	/** Where the next request starts. Null when all photos are here. */
	#next: string | null;
	#loading: Promise<void> | undefined;

	constructor(album: string, filter: StudioFilter, first: StudioPhotoPage) {
		this.#album = album;
		this.#filter = filter;
		this.shown = first.photos;
		this.total = first.total;
		this.#next = first.next;
	}

	more = (limit?: number) =>
		(this.#loading ??= this.#fetch(limit).finally(() => (this.#loading = undefined)));

	async #fetch(limit = 120) {
		if (!this.#next) return;
		this.failed = false;
		try {
			const { data } = await createApi(location.origin)
				.internal.albums({ album: this.#album })
				.photos.get({ query: { ...this.#filter, after: this.#next, limit } });
			if (!data) throw new Error('No photos');
			// eslint-disable-next-line svelte/prefer-svelte-reactivity -- only for this call
			const here = new Set(this.shown.map(({ id }) => id));
			this.shown = [...this.shown, ...data.photos.filter(({ id }) => !here.has(id))];
			this.#next = data.next;
			this.total = data.next ? Math.max(data.total, this.shown.length + 1) : this.shown.length;
		} catch {
			this.failed = true;
		}
	}

	/** The photos at these places. Undefined when some of them could not be loaded. */
	async at(places: number[]) {
		const last = Math.max(...places);
		while (this.shown.length <= last && this.#next) {
			await this.more(mostPerRequest);
			if (this.failed) return;
		}
		return places.flatMap((place) => this.shown[place] ?? []);
	}

	#belongs = ({ sections }: StudioPhoto) => {
		const { section, unsorted } = this.#filter;
		return section ? sections.includes(section) : !unsorted || !sections.length;
	};

	/** Puts a new photo at its place. One that belongs further down than we have come is only counted. */
	add(photo: StudioPhoto) {
		if (!this.#belongs(photo) || this.shown.some(({ id }) => id === photo.id)) return;
		this.total++;
		const after = this.shown.findIndex((other) => inOrder(photo, other) < 0);
		if (after >= 0) this.shown = this.shown.toSpliced(after, 0, photo);
		else if (!this.#next) this.shown = [...this.shown, photo];
	}

	remove(ids: string[]) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- only for this call
		const gone = new Set(ids);
		const left = this.shown.filter(({ id }) => !gone.has(id));
		this.total -= this.shown.length - left.length;
		this.shown = left;
	}

	/** Shows that photos were put in a section or taken out. Returns whether some left this list. */
	move(ids: string[], section: string, into: boolean) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- only for this call
		const moved = new Set(ids);
		const next = this.shown.map((photo) =>
			moved.has(photo.id)
				? {
						...photo,
						sections: into
							? [...photo.sections.filter((slug) => slug !== section), section]
							: photo.sections.filter((slug) => slug !== section)
					}
				: photo
		);
		const gone = next.filter((photo) => !this.#belongs(photo)).map(({ id }) => id);
		this.shown = next;
		this.remove(gone);
		return gone.length > 0;
	}
}
