import type { AlbumPhoto } from './album-photos.svelte';
import { createApi } from './api';

export type FoundAlbum = {
	slug: string;
	name: string;
	nameEn: string | null;
	date: string | null;
	photos: AlbumPhoto[];
};
/** `mine`: the person who took the selfie. `person`: someone who was chosen in a photo. */
export type Whom = 'mine' | 'person';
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

	keep(album: string, whom: Whom, found: Photos) {
		this.#inAlbum = { ...this.#inAlbum, [album]: { ...this.#inAlbum[album], [whom]: found } };
	}
	keepAll(albums: FoundAlbum[], face: string) {
		this.all = { albums, face };
		for (const { slug, photos } of albums) this.keep(slug, 'mine', { photos, face });
	}

	forget() {
		this.all = undefined;
		this.#inAlbum = {};
	}

	/** So that a photo that comes up again has the heart it was given. */
	setFavorite(ids: string[], favorite: boolean) {
		const change = (photos: AlbumPhoto[]) =>
			photos.map((photo) => (ids.includes(photo.id) ? { ...photo, favorite } : photo));
		this.#inAlbum = Object.fromEntries(
			Object.entries(this.#inAlbum).map(([album, found]) => [
				album,
				Object.fromEntries(
					Object.entries(found).map(([whom, { photos, face }]) => [
						whom,
						{ photos: change(photos), face }
					])
				)
			])
		);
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
