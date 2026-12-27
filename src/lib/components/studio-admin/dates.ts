import { getLocale } from '#lib/paraglide/runtime.js';

/** The day of an ISO 8601 time, in Thai time. */
export const showDay = (at: string) =>
	new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeZone: 'Asia/Bangkok' }).format(
		new Date(at)
	);
