/** How many seconds a photo can stay in the slideshow. */
export const slideshowTimes = [3, 5, 10, 15];

const key = 'slideshow-seconds';

/** The time that was chosen on this device before. */
export function readSlideshowTime() {
	try {
		const seconds = Number(localStorage.getItem(key));
		if (slideshowTimes.includes(seconds)) return seconds;
	} catch {
		// The browser keeps nothing for this site.
	}
	return 5;
}

export function saveSlideshowTime(seconds: number) {
	try {
		localStorage.setItem(key, String(seconds));
	} catch {
		// Then it holds until the page is closed.
	}
}
