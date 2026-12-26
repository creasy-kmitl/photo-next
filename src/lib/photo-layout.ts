/** `grid`: whole photos in rows of equal height, the default. `masonry`: in columns of equal width. */
export const photoLayouts = ['grid', 'masonry'] as const;
export type PhotoLayout = (typeof photoLayouts)[number];

/** Remembers the choice on this device. The server reads it, so the page opens in the right layout. */
export const photoLayoutCookie = 'photo_layout';

export const readPhotoLayout = (value: string | undefined): PhotoLayout =>
	photoLayouts.find((layout) => layout === value) ?? photoLayouts[0];

/** Where a photo goes: its column, and what is above it there, in column widths and in gaps. */
export type Place = { column: number; above: number; gaps: number };

/** About how high the gap is, compared to the width of a column. */
const gapHeight = 0.02;

/**
 * Puts every photo in the shortest column so far, so they stay in order from the top. More photos
 * at the end never move the ones before them. `ratios`: width divided by height.
 */
export function masonry(ratios: number[], count: number) {
	const columns = Array.from({ length: count }, (_, column) => ({ column, above: 0, gaps: 0 }));
	const height = ({ above, gaps }: Place) => above + gaps * gapHeight;
	const places = ratios.map((ratio): Place => {
		const shortest = columns.reduce((a, b) => (height(b) < height(a) - 1e-6 ? b : a));
		const place = { ...shortest };
		shortest.above += 1 / ratio;
		shortest.gaps += 1;
		return place;
	});
	return { places, columns };
}
