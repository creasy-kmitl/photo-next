/** The browser has these. It can still need a moment to show one again, as when people start choosing photos. */
const seen = new Set<string>();

/** For a picture with a transition of its opacity: it appears softly when it arrives the first time. */
export function fadeIn(picture: HTMLImageElement) {
	if (picture.complete) seen.add(picture.src);
	if (seen.has(picture.src)) return;
	const show = () => {
		picture.style.opacity = '';
		seen.add(picture.src);
	};
	picture.style.opacity = '0';
	picture.addEventListener('load', show);
	picture.addEventListener('error', show);
	return () => {
		// The picture can stay on the page, such as the cover of an album that became the first one.
		picture.style.opacity = '';
		picture.removeEventListener('load', show);
		picture.removeEventListener('error', show);
	};
}
