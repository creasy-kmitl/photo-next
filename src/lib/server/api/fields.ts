import { t } from 'elysia';
import { blurPattern, blurSide } from '../../blur';
import { photoSorts } from '../../photo-sort';

export const text = (description: string) => t.String({ description });
export const textOrNull = (description: string) => t.Union([t.String(), t.Null()], { description });
export const photoSort = t.UnionEnum([...photoSorts], {
	description:
		'By the time a photo was taken, or uploaded if its file does not say: `newest` or `oldest` first. `newest` if left out.'
});
export const pixels = (description: string) => t.Union([t.Integer(), t.Null()], { description });
/** A photo in a list, such as those of an album. */
export const listedPhoto = t.Object({
	id: text('ID of the photo'),
	width: pixels('Width of the original in pixels, or null if unknown'),
	height: pixels('Height of the original in pixels, or null if unknown'),
	thumbUrl: textOrNull('Address of a small copy, for lists'),
	previewUrl: textOrNull('Address of a larger copy, for full screen'),
	blurUrl: textOrNull(
		'A few pixels of the photo as a `data:` address, to show until a copy is here, or null if there are none'
	),
	uploader: t.Union(
		[
			t.Object({
				name: text('Name to show'),
				avatarUrl: textOrNull('Address of the profile picture, or null if there is none')
			}),
			t.Null()
		],
		{
			description: 'Who uploaded it, or null if that person does not want to be shown'
		}
	),
	favorite: t.Boolean({
		description:
			'Whether it is a favorite of the person who asks. `false` when nobody is logged in.'
	})
});
/** A small copy of a small copy, which `toBlur` makes. */
export const blur = (picture: string) =>
	t.Optional(
		t.String({
			pattern: blurPattern,
			description: `The ${picture} with at most ${blurSide} pixels on the longer side, to show until the real one is here: a BMP with 24 bits per pixel, as a \`data:\` address`
		})
	);
