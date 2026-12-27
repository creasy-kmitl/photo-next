import { getLocale } from '#lib/paraglide/runtime.js';

export const showNumber = (value: number) => new Intl.NumberFormat(getLocale()).format(value);

export const showDate = (date: string) =>
	new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeZone: 'UTC' }).format(
		new Date(date)
	);

/** Bytes as people read them, such as `4.2 MB`. A small file is never `0 MB`. */
export function showSize(bytes: number) {
	if (bytes > 0 && bytes < 1024 ** 2) return `${showNumber(Math.ceil(bytes / 1024))} KB`;
	const large = bytes >= 1024 ** 3;
	const number = new Intl.NumberFormat(getLocale(), {
		maximumFractionDigits: large ? 2 : bytes < 10 * 1024 ** 2 ? 1 : 0
	});
	return `${number.format(bytes / 1024 ** (large ? 3 : 2))} ${large ? 'GB' : 'MB'}`;
}
