type Box = { x: number; y: number; width: number; height: number };

/** A square around a face with some room, in parts of a photo with this width divided by height. */
export function faceSquare({ x, y, width, height }: Box, ratio: number) {
	const side = Math.max(width, height / ratio) * 1.15;
	return {
		left: x + width / 2 - side / 2,
		top: y + height / 2 - (side * ratio) / 2,
		width: side,
		height: side * ratio
	};
}

/** A small round picture of a face, cut out of a photo that is on the page or of the camera. */
export function cutFace(
	source: HTMLImageElement | HTMLCanvasElement,
	{ left, top, width }: { left: number; top: number; width: number }
) {
	const whole = 'naturalWidth' in source ? source.naturalWidth : source.width;
	const high = 'naturalHeight' in source ? source.naturalHeight : source.height;
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = 288;
	const side = width * whole;
	canvas
		.getContext('2d')
		?.drawImage(source, left * whole, top * high, side, side, 0, 0, canvas.width, canvas.height);
	try {
		return canvas.toDataURL('image/jpeg', 0.85);
	} catch {
		// The photo came from another address, which keeps canvases from being read.
		return '';
	}
}
