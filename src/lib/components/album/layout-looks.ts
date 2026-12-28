import LayoutDashboardIcon from '@lucide/svelte/icons/layout-dashboard';
import LayoutGridIcon from '@lucide/svelte/icons/layout-grid';
import { m } from '#lib/paraglide/messages.js';
import type { PhotoLayout } from '#lib/photo-layout.js';

/** A function, because the language differs from visitor to visitor. */
export const layoutLooks = () =>
	({
		grid: { name: m.photos_layout_grid(), Icon: LayoutGridIcon },
		masonry: { name: m.photos_layout_masonry(), Icon: LayoutDashboardIcon }
	}) satisfies Record<PhotoLayout, unknown>;
