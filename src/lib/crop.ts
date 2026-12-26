/** A square part of a picture, in pixels of the picture. */
export type Crop = { x: number; y: number; size: number };
type Size = { width: number; height: number };

export const closestZoom = 4;

const within = (value: number, most: number) => Math.min(Math.max(value, 0), Math.max(most, 0));

const inside = ({ x, y, size }: Crop, { width, height }: Size): Crop => ({
	x: within(x, width - size),
	y: within(y, height - size),
	size
});

/** The largest square, in the middle. */
export function widestCrop(picture: Size): Crop {
	const size = Math.min(picture.width, picture.height);
	return { x: (picture.width - size) / 2, y: (picture.height - size) / 2, size };
}

export const zoomOf = (crop: Crop, picture: Size) =>
	Math.min(picture.width, picture.height) / crop.size;

/** Moves the square, by parts of its own size, and stops at the edges of the picture. */
export const moveCrop = (crop: Crop, picture: Size, right: number, down: number) =>
	inside({ ...crop, x: crop.x + right * crop.size, y: crop.y + down * crop.size }, picture);

/** Zooms in from 1 to `closestZoom`, around the middle of the square. */
export function zoomCrop(crop: Crop, picture: Size, zoom: number) {
	const size = Math.min(picture.width, picture.height) / Math.min(Math.max(zoom, 1), closestZoom);
	const grow = (crop.size - size) / 2;
	return inside({ x: crop.x + grow, y: crop.y + grow, size }, picture);
}
