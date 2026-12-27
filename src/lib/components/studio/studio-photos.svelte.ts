import { createApi } from '#lib/api.js';
import { PhotoChanges } from './photo-changes.svelte';
import type { PhotoSort } from '#lib/photo-sort.js';
import type { StudioPhoto, StudioPhotoPage } from './types';

/** Which photos of the album. All of them when both are left out. */
export type StudioFilter = { section?: string; unsorted?: boolean };

const mostPerRequest = 500;
const oldestFirst = (a: StudioPhoto, b: StudioPhoto) =>
	a.takenAt === b.takenAt ? (a.id < b.id ? -1 : 1) : a.takenAt < b.takenAt ? -1 : 1;

type Query = StudioFilter & { sort?: PhotoSort };

const ask = async (album: string, filter: Query, after: string | null, limit: number) => {
	const { data } = await createApi(location.origin)
		.internal.albums({ album })
		.photos.get({ query: { ...filter, ...(after && { after }), limit } });
	if (!data) throw new Error('No photos');
	return data;
};
/** All of them from the server, a part at a time. Stops early when `enough` says so. */
export async function savedPhotos(
	album: string,
	filter: StudioFilter = {},
	enough: (photos: StudioPhoto[]) => boolean = () => false
) {
	const photos: StudioPhoto[] = [];
	let next: string | null = null;
	do {
		const page = await ask(album, filter, next, mostPerRequest);
		photos.push(...page.photos);
		next = page.next;
	} while (next && !enough(photos));
	return photos;
}

/** The photos of an album while people work on it, with what they changed and did not save yet. */
export class StudioPhotos {
	failed = $state(false);

	readonly #album: string;
	readonly #filter: StudioFilter;
	readonly #sort: PhotoSort;
	readonly #changes: PhotoChanges;
	/** As they are saved, from the first one on. */
	#saved = $state.raw<StudioPhoto[]>([]);
	#total = $state(0);
	/** Where the next request starts. Null when all photos are here, undefined when none are. */
	#next = $state.raw<string | null>();
	#loading: Promise<void> | undefined;

	constructor(
		album: string,
		filter: StudioFilter,
		first: StudioPhotoPage,
		sort: PhotoSort,
		changes = new PhotoChanges()
	) {
		this.#album = album;
		this.#filter = filter;
		this.#sort = sort;
		this.#changes = changes;
		this.#saved = first.photos;
		this.#total = first.total;
		this.#next = first.next;
	}

	#inOrder = (a: StudioPhoto, b: StudioPhoto) =>
		this.#sort === 'oldest' ? oldestFirst(a, b) : oldestFirst(b, a);
	#belongs = ({ sections }: StudioPhoto) => {
		const { section, unsorted } = this.#filter;
		return section ? sections.includes(section) : !unsorted || !sections.length;
	};

	readonly total = $derived.by(() => this.#total + this.#changes.difference(this.#belongs));
	/** The ones that are here, from the first one on. */
	readonly shown = $derived.by(() => {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- only for this call
		const here = new Set(this.#saved.map(({ id }) => id));
		const last = this.#saved.at(-1);
		// They come from other sections. Those that belong further down wait for the ones before them.
		const moved = this.#changes.photos.filter(
			(photo) =>
				!here.has(photo.id) && (this.#next === null || (last && this.#inOrder(photo, last) < 0))
		);
		const photos = [...this.#saved, ...moved].flatMap((photo) => {
			const after = this.#changes.after(photo);
			return after && this.#belongs(after) ? after : [];
		});
		return moved.length ? photos.sort(this.#inOrder) : photos;
	});

	more = (limit?: number) =>
		(this.#loading ??= this.#fetch(limit).finally(() => (this.#loading = undefined)));

	async #fetch(limit = 120) {
		if (this.#next === null) return;
		this.failed = false;
		try {
			const query = { ...this.#filter, sort: this.#sort };
			const page = await ask(this.#album, query, this.#next ?? null, limit);
			// eslint-disable-next-line svelte/prefer-svelte-reactivity -- only for this call
			const here = new Set(this.#saved.map(({ id }) => id));
			this.#saved = [...this.#saved, ...page.photos.filter(({ id }) => !here.has(id))];
			this.#next = page.next;
			this.#total = page.next ? Math.max(page.total, this.#saved.length + 1) : this.#saved.length;
		} catch {
			this.failed = true;
		}
	}

	/** Loads as many as there are now again, after changes were saved. */
	async reload() {
		await this.#loading;
		const wanted = Math.max(120, this.#saved.length);
		try {
			let photos: StudioPhoto[] = [];
			let next: string | null = null;
			let total: number;
			do {
				const limit = Math.min(mostPerRequest, wanted - photos.length);
				const query = { ...this.#filter, sort: this.#sort };
				const page = await ask(this.#album, query, next, limit);
				photos = [...photos, ...page.photos];
				({ next, total } = page);
			} while (next && photos.length < wanted);
			this.#saved = photos;
			this.#next = next;
			this.#total = total;
		} catch {
			// Better none than old ones. People can try again.
			this.#saved = [];
			this.#next = undefined;
			this.failed = true;
		}
	}

	/** The photos at these places. Undefined when some of them could not be loaded. */
	async at(places: number[]) {
		const last = Math.max(...places);
		while (this.shown.length <= last && this.#next !== null) {
			await this.more(mostPerRequest);
			if (this.failed) return;
		}
		return places.flatMap((place) => this.shown[place] ?? []);
	}

	/** Puts a new photo at its place. One that belongs further down than we have come is only counted. */
	add(photo: StudioPhoto) {
		if (!this.#belongs(photo) || this.#saved.some(({ id }) => id === photo.id)) return;
		this.#total++;
		const after = this.#saved.findIndex((other) => this.#inOrder(photo, other) < 0);
		if (after >= 0) this.#saved = this.#saved.toSpliced(after, 0, photo);
		else if (this.#next === null) this.#saved = [...this.#saved, photo];
	}
}
