import { t } from 'elysia';
import { photoSorts } from '../../photo-sort';

export const text = (description: string) => t.String({ description });
export const textOrNull = (description: string) => t.Union([t.String(), t.Null()], { description });
export const photoSort = t.UnionEnum([...photoSorts], {
	description:
		'By the time a photo was taken, or uploaded if its file does not say: `newest` or `oldest` first. `newest` if left out.'
});
