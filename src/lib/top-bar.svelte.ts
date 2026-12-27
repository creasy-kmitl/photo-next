/** Above this the bar never leaves, because the page's own search and categories are in sight. */
const nearTop = 128;

let scrolled = $state(false);
let away = $state(false);
let last = 0;

/** The keyboard is in the bar, or someone types in its search box. */
const inUse = () => Boolean(document.activeElement?.matches('[data-top-bar] :focus-visible'));

/** The bar at the top of every page. What moves along with it has `data-top-bar`. */
export const topBar = {
	/** The page is not at its very top. */
	get scrolled() {
		return scrolled;
	},
	/** Out of sight, because the page is being scrolled down. */
	get away() {
		return away;
	},
	follow: () => {
		// Safari scrolls past both ends and bounces back, which is not a change of direction.
		const end = document.documentElement.scrollHeight - innerHeight;
		const now = Math.max(0, Math.min(scrollY, end));
		scrolled = now > 8;
		if (now <= nearTop || inUse()) away = false;
		else if (Math.abs(now - last) < 6) return;
		else away = now > last;
		last = now;
	},
	/** The page itself has just scrolled. Nobody chose a direction, so the bar stays as it is. */
	ignoreScroll: () => {
		last = scrollY;
	},
	showForKeyboard: () => {
		if (inUse()) away = false;
	}
};
