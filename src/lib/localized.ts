import { getLocale } from '#lib/paraglide/runtime.js';

/** The English text on an English page, if there is one. Otherwise the text everyone gets. */
export const localized = <T extends string | null>(text: T, english: string | null): T | string =>
	(getLocale() === 'en' && english) || text;
