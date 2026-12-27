const words = new Intl.Segmenter('th', { granularity: 'word' });
const letters = new Intl.Segmenter('th', { granularity: 'grapheme' });

const split = (segmenter: Intl.Segmenter, text: string) =>
	Array.from(segmenter.segment(text), ({ segment }) => segment);

/** Text that is cut off with an ellipsis where it gets too wide. */
function cut(text: string, fits: (text: string) => boolean) {
	const kept = split(letters, text);
	while (kept.length && !fits(`${kept.join('').trimEnd()}…`)) kept.pop();
	return `${kept.join('').trimEnd()}…`;
}

/**
 * Breaks text into lines, between words also in Thai, which has no spaces between them. What does
 * not fit in the last line is cut off.
 */
export function toLines(text: string, most: number, fits: (text: string) => boolean) {
	const lines: string[] = [];
	let line = '';
	// Nobody reads more on a card, and each word takes time to measure.
	const parts = split(words, split(letters, text).slice(0, 150).join(''));
	for (const [index, part] of parts.entries()) {
		if (!line.trim() || fits(line + part)) {
			line += part;
			continue;
		}
		if (lines.length === most - 1) {
			line = cut(line + parts.slice(index).join(''), fits);
			break;
		}
		lines.push(line);
		line = part;
	}
	return [...lines, line]
		.map((line) => line.trim())
		.flatMap((line) => {
			if (!line) return [];
			return fits(line) ? [line] : [cut(line, fits)];
		});
}
