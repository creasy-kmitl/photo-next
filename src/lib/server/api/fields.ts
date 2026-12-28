import { t } from 'elysia';
import { blurPattern, blurSide } from '../../blur';
import { photoSorts } from '../../photo-sort';

export const text = (description: string) => t.String({ description });
export const textOrNull = (description: string) => t.Union([t.String(), t.Null()], { description });
export const photoSort = t.UnionEnum([...photoSorts], {
	description:
		'By the time a photo was taken, or uploaded if its file does not say: `newest` or `oldest` first. `newest` if left out.'
});
/** A small copy of a small copy, which `toBlur` makes. */
export const blur = (picture: string) =>
	t.Optional(
		t.String({
			pattern: blurPattern,
			description: `The ${picture} with at most ${blurSide} pixels on the longer side, to show until the real one is here: a BMP with 24 bits per pixel, as a \`data:\` address`
		})
	);
