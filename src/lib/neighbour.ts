export type Box = { left: number; top: number; right: number; bottom: number };

const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] as const;
export type ArrowKey = (typeof keys)[number];
export const isArrowKey = (key: string): key is ArrowKey => keys.some((arrow) => arrow === key);

/**
 * The place of the box that lies next to this one on the screen, whatever their order in the list is.
 * Up and down stay in the column. Undefined at the edge.
 */
export function neighbour(boxes: Box[], from: number, key: ArrowKey): number | undefined {
	const here = boxes[from];
	const middle = (here.top + here.bottom) / 2;
	const sideways = key === 'ArrowLeft' || key === 'ArrowRight';
	const sign = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
	let best: { place: number; away: number; off: number } | undefined;
	boxes.forEach((box, place) => {
		const away = sign * (sideways ? box.left - here.left : box.top - here.top);
		const inLine = sideways
			? box.top < here.bottom && box.bottom > here.top
			: Math.abs(box.left - here.left) < 1;
		if (away < 1 || !inLine) return;
		// Of several photos beside a tall one, the one beside its middle.
		const off = sideways ? Math.max(box.top - middle, middle - box.bottom, 0) : 0;
		if (!best || away < best.away - 1 || (away < best.away + 1 && off < best.off))
			best = { place, away, off };
	});
	return best?.place;
}
