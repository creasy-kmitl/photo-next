/** How many seconds a photo can stay in the slideshow. */
export const slideshowTimes = [3, 5, 10, 15];

export type SlideshowSettings = {
	seconds: number;
	/** Shows a strip below the photo, with the album, the camera and a QR code. */
	badge: boolean;
};

const key = 'slideshow';

/** What was chosen on this device before. */
export function readSlideshowSettings(): SlideshowSettings {
	let saved: Partial<SlideshowSettings> | null = null;
	try {
		saved = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<SlideshowSettings> | null;
	} catch {
		// The browser keeps nothing for this site, or something else wrote there.
	}
	const seconds = slideshowTimes.find((time) => time === saved?.seconds) ?? 5;
	return { seconds, badge: saved?.badge === true };
}

export function saveSlideshowSettings(settings: SlideshowSettings) {
	try {
		localStorage.setItem(key, JSON.stringify(settings));
	} catch {
		// Then it holds until the page is closed.
	}
}
