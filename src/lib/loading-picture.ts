import building from '#lib/assets/building.svg';
import buildingStill from '#lib/assets/building-still.svg';

export const lessMotion = '(prefers-reduced-motion: reduce)';

/** What people see during a long wait. The still one is for those who ask for less motion. */
export const loadingPicture = { moving: building, still: buildingStill };

/** Fetches the picture early, so that it is there when the connection is slow. */
export function preloadLoadingPicture() {
	const picture = new Image();
	picture.fetchPriority = 'low';
	picture.src = matchMedia(lessMotion).matches ? loadingPicture.still : loadingPicture.moving;
}
