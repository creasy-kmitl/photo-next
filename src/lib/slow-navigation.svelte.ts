import { navigating } from '$app/state';
import type { Navigation } from '$app/navigation';

/** Shorter waits show no picture, because one that flashes past makes the site feel slower. */
const noticeable = 500;
/** After this, a press that shows nothing feels like one that did not work. */
export const atOnce = 100;

/**
 * `current` is true once `waiting` has been true for `after` milliseconds, until it no longer is.
 * Call it while a component is being created.
 */
export function longWait(waiting: () => boolean, after = noticeable) {
	let long = $state(false);
	const now = $derived(waiting());

	$effect(() => {
		if (!now) return;
		const timer = setTimeout(() => (long = true), after);
		return () => {
			clearTimeout(timer);
			long = false;
		};
	});

	return {
		get current() {
			return long && now;
		}
	};
}

/** The same, for the wait for a page that `matches`. */
export const slowNavigation = (
	matches: (from: Navigation['from'], to: NonNullable<Navigation['to']>) => boolean,
	after?: number
) =>
	longWait(
		// A page outside the app is left to the browser, which shows its own progress.
		() =>
			navigating.to !== null && !navigating.willUnload && matches(navigating.from, navigating.to),
		after
	);
