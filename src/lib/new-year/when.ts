// The party for the new year. All of it goes by the clock of the visitor's own device.
export const oldYear = '2026';
export const newYear = '2027';

/** Seconds that are counted down on the whole screen, and how long the fireworks there last. */
export const countdown = 60;
export const party = 14;

const at = (day: number) => new Date(Number(newYear), 0, day).getTime();
/** Midnight, and the ends of 3 and 7 January. */
export const midnight = () => at(1);
const fireworksEnd = () => at(4);
const barEnd = () => at(8);

/** What there is to see at a moment, and when to look again. */
export function newYearAt(now: number) {
	const seconds = (now - midnight()) / 1000;
	const changes = [
		// A little earlier, to fetch the pictures.
		midnight() - (countdown + 120) * 1000,
		midnight() - countdown * 1000,
		midnight(),
		midnight() + party * 1000,
		fireworksEnd(),
		barEnd()
	];
	return {
		soon: now >= changes[0] && seconds < party,
		counting: seconds >= -countdown && seconds < party,
		bar: seconds >= 0 && now < barEnd(),
		fireworks: seconds >= 0 && now < fireworksEnd(),
		/** Milliseconds until something changes, or nothing when it is all over. */
		next: changes.map((change) => change - now).find((wait) => wait > 0)
	};
}

/**
 * `?newyear=10` shows the last ten seconds now, and `?newyear=0` the site right after midnight.
 * Anything else that is not a number of seconds is left alone.
 */
export function previewSeconds(search: string) {
	const text = new URLSearchParams(search).get('newyear');
	if (!text || !/^\d{1,2}$/.test(text)) return;
	return Math.min(Number(text), countdown);
}
