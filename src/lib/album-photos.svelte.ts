import { createApi } from './api';

export type AlbumPhoto = {
	id: string;
	width: number | null;
	height: number | null;
	thumbUrl: string | null;
	previewUrl: string | null;
	/** Null when that person does not want to be shown. */
	uploader: { name: string; avatarUrl: string | null } | null;
	favorite: boolean;
};
export type PhotoPage = { photos: AlbumPhoto[]; page: number; total: number };

/** Which photos of the album. All of them when both are left out. */
export type PhotoFilter = { section?: string; favorites?: boolean };

/** Photos per request. The page's own load asks for the same number. */
export const photosPerPage = 60;

/** The photos of an album, one of its sections or the viewer's favorites in it. Fetches them page by page, when they are needed. */
export class AlbumPhotos {
	readonly total: number;
	/** The last request did not work. */
	failed = $state(false);

	readonly #album: string;
	readonly #filter: PhotoFilter;
	/** By place in the album. Has holes where a page is not here yet. */
	#photos = $state.raw<(AlbumPhoto | undefined)[]>([]);
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- nothing on the page depends on it
	readonly #requests = new Map<number, Promise<void>>();

	constructor(album: string, filter: PhotoFilter, first: PhotoPage, ...more: PhotoPage[]) {
		this.#album = album;
		this.#filter = filter;
		this.total = first.total;
		this.#photos = Array.from({ length: first.total });
		for (const page of [first, ...more]) this.#add(page);
	}

	at = (index: number) => this.#photos[index];

	/** The photos from the first one up to the first hole. */
	readonly shown = $derived.by(() => {
		const hole = this.#photos.indexOf(undefined);
		return (hole < 0 ? this.#photos : this.#photos.slice(0, hole)) as AlbumPhoto[];
	});

	#add({ photos, page }: PhotoPage) {
		const next = [...this.#photos];
		photos.forEach((photo, index) => (next[(page - 1) * photosPerPage + index] = photo));
		// Photos can be added to the album while it is open. The next visit shows them.
		this.#photos = next.slice(0, this.total);
	}

	/** Makes sure that the photo at this place is here. */
	need(index: number): Promise<void> {
		if (index < 0 || index >= this.total || this.at(index)) return Promise.resolve();
		const page = Math.floor(index / photosPerPage) + 1;
		const running = this.#requests.get(page);
		if (running) return running;
		const request = this.#fetch(page).finally(() => this.#requests.delete(page));
		this.#requests.set(page, request);
		return request;
	}

	/** Everything up to and including this place, so that the list on the page has it. */
	async needUpTo(index: number) {
		const pages = Math.floor(index / photosPerPage) + 1;
		await Promise.all(Array.from({ length: pages }, (_, page) => this.need(page * photosPerPage)));
	}

	more = () => this.need(this.shown.length);

	async #fetch(page: number) {
		this.failed = false;
		try {
			const { data } = await createApi(location.origin)
				.v1.albums({ album: this.#album })
				.photos.get({
					query: { page, limit: photosPerPage, ...this.#filter }
				});
			if (data?.photos.length) this.#add(data);
			else this.failed = true;
		} catch {
			this.failed = true;
		}
	}
}
