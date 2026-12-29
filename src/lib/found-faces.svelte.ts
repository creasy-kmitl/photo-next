import type { AlbumPhoto } from './album-photos.svelte';
import { createApi } from './api';

export type FoundAlbum = {
	slug: string;
	name: string;
	nameEn: string | null;
	date: string | null;
	photos: AlbumPhoto[];
};
/** `mine`: the person who took the selfie. Every other one is someone who was chosen in a photo. */
export type Whom = 'mine' | `person-${string}`;
/** `face`: the address of a small picture of whom they show. */
type Photos = { photos: AlbumPhoto[]; face: string };

export type SearchProblem = 'login' | 'suspended' | 'too-many' | 'failed';

/**
 * What searches by face found, until the page is closed or loaded again. Nothing of it is kept on
 * the device or in an address, so that nobody else finds it there.
 */
class FoundFaces {
	/** From the last search of all albums. */
	all = $state.raw<{ albums: FoundAlbum[]; face: string }>();
	/** By the slug of the album. */
	#inAlbum = $state.raw<Record<string, Partial<Record<Whom, Photos>>>>({});

	in = (album: string, whom: Whom): Photos | undefined => this.#inAlbum[album]?.[whom];

	#keep(album: string, whom: Whom, found: Photos) {
		this.#inAlbum = { ...this.#inAlbum, [album]: { ...this.#inAlbum[album], [whom]: found } };
	}
	/** After a selfie in one album. */
	keepMine(album: string, found: Photos) {
		this.#keep(album, 'mine', found);
		if (!this.all) return;
		// Both pages show the same photos in the same places.
		const albums = this.all.albums
			.map((other) => (other.slug === album ? { ...other, photos: found.photos } : other))
			.filter(({ photos }) => photos.length);
		this.all = { ...this.all, albums };
	}
	/** Returns what to look them up with. Never the same twice, as the history can hold old ones. */
	keepPerson(album: string, found: Photos): Whom {
		const whom: Whom = `person-${crypto.randomUUID()}`;
		this.#keep(album, whom, found);
		return whom;
	}
	/** After a selfie for all albums. Someone else may have taken the one before. */
	keepAll(albums: FoundAlbum[], face: string) {
		this.all = { albums, face };
		this.#inAlbum = Object.fromEntries(
			Object.entries(this.#inAlbum).map(([album, found]) => [album, { ...found, mine: undefined }])
		);
		for (const { slug, photos } of albums) this.#keep(slug, 'mine', { photos, face });
	}

	forget() {
		this.all = undefined;
		this.#inAlbum = {};
	}

	/**
	 * So that a photo that comes up again has the heart it was given. Changes the photos themselves: a
	 * new list would take people back to its start. `Favorites` shows the change on the page.
	 */
	setFavorite(ids: string[], favorite: boolean) {
		const chosen = new Set(ids);
		for (const found of Object.values(this.#inAlbum))
			for (const list of Object.values(found))
				for (const photo of list?.photos ?? []) if (chosen.has(photo.id)) photo.favorite = favorite;
	}
}
export const foundFaces = new FoundFaces();

type Wanted = { album?: string } & (
	{ vector: string; photo?: never; face?: never } | { vector?: never; photo: string; face: number }
);

/** The albums with photos of this person, or why there are none. */
export async function searchFaces(
	wanted: Wanted
): Promise<{ albums: FoundAlbum[] } | { problem: SearchProblem }> {
	try {
		const { data, error } = await createApi(location.origin).internal['face-search'].post(wanted);
		if (data) return { albums: data.albums };
		const problems: Record<number, SearchProblem> = {
			401: 'login',
			403: 'suspended',
			429: 'too-many'
		};
		return { problem: problems[Number(error.status)] ?? 'failed' };
	} catch {
		return { problem: 'failed' };
	}
}
