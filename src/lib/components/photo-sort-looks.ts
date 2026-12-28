import CalendarArrowDownIcon from '@lucide/svelte/icons/calendar-arrow-down';
import CalendarArrowUpIcon from '@lucide/svelte/icons/calendar-arrow-up';
import { m } from '#lib/paraglide/messages.js';
import type { PhotoSort } from '#lib/photo-sort.js';

/** A function, because the language differs from visitor to visitor. */
export const sortLooks = () =>
	({
		newest: { name: m.photos_sort_newest(), Icon: CalendarArrowDownIcon },
		oldest: { name: m.photos_sort_oldest(), Icon: CalendarArrowUpIcon }
	}) satisfies Record<PhotoSort, unknown>;
