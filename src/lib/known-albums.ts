import { browser } from '$app/env';

/** What the card of an album shows, and its page as well. */
export type KnownAlbum = {
	slug: string;
	name: string;
	nameEn: string | null;
	description: string | null;
	descriptionEn: string | null;
	date: string | null;
	photos: number;
	logoUrl: string | null;
};

const known = new Map<string, KnownAlbum>();

/** Remembers the albums of a list, so that the page of one can show its name at once. */
export function knowAlbums(albums: KnownAlbum[]) {
	// Never on the server, which works for everyone.
	if (browser) for (const album of albums) known.set(album.slug, album);
}
export const knownAlbum = (slug: string) => known.get(slug);
