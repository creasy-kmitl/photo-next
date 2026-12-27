/** What the card shows. */
export type CardAlbum = {
	name: string;
	date: string | null;
	coverUrl: string | null;
	category: { name: string } | null;
};

/** Raise it after changing how the card looks, so that other sites fetch it again. */
const look = 1;

/** Changes when the card does. In its address, because other sites keep a picture for long. */
export async function cardVersion({ name, date, coverUrl, category }: CardAlbum) {
	const shown = JSON.stringify([look, name, date, coverUrl, category?.name]);
	const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(shown));
	return Array.from(new Uint8Array(hash, 0, 8), (byte) => byte.toString(16).padStart(2, '0')).join(
		''
	);
}
