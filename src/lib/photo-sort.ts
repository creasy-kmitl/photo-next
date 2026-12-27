/** By the time a photo was taken, or uploaded when its file does not say. The first is the default. */
export const photoSorts = ['newest', 'oldest'] as const;
export type PhotoSort = (typeof photoSorts)[number];

/** Remembers the choice on this device, for albums and for the studio. The server reads it too. */
export const photoSortCookie = 'photo_sort';

export const readPhotoSort = (value: string | undefined): PhotoSort =>
	photoSorts.find((sort) => sort === value) ?? photoSorts[0];

/** Only in the browser. For a year. The page has to load its photos again after this. */
export function keepPhotoSort(sort: PhotoSort) {
	document.cookie = `${photoSortCookie}=${sort}; path=/; max-age=31536000; samesite=lax`;
}
