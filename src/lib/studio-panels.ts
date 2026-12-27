// How wide people made the panels of the studio, in pixels. In a cookie, so that the server knows it
// too and nothing moves when the page opens.
export const panelsCookie = 'studio-panels';
export type Panels = { list: number; details: number };

export const narrowest = { list: 240, photos: 380, details: 300 };
const usual: Panels = { list: 288, details: 352 };

export function readPanels(cookie = ''): Panels {
	const [list, details] = cookie.split('-').map(Number);
	const fits = (size: number, least: number) => size >= least && size < 3000;
	return {
		list: fits(list, narrowest.list) ? list : usual.list,
		details: fits(details, narrowest.details) ? details : usual.details
	};
}
/** For `document.cookie`. */
export const writePanels = ({ list, details }: Panels) =>
	`${panelsCookie}=${Math.round(list)}-${Math.round(details)}; path=/studio; max-age=31536000; samesite=lax`;
