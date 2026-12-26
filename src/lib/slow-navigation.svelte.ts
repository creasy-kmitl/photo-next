import { navigating } from '$app/state';
import type { Navigation } from '$app/navigation';

/** Shorter waits show nothing, because a picture that flashes past makes the site feel slower. */
const noticeable = 500;

/**
 * `current` is true while people have waited long enough to notice for a page that `matches`.
 * Call it while a component is being created.
 */
export function slowNavigation(
	matches: (from: Navigation['from'], to: NonNullable<Navigation['to']>) => boolean
) {
	let slow = $state(false);
	// A page outside the app is left to the browser, which shows its own progress.
	const waiting = $derived(
		navigating.to !== null && !navigating.willUnload && matches(navigating.from, navigating.to)
	);

	$effect(() => {
		if (!waiting) return;
		const timer = setTimeout(() => (slow = true), noticeable);
		return () => {
			clearTimeout(timer);
			slow = false;
		};
	});

	return {
		get current() {
			return slow;
		}
	};
}
