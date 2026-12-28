import { untrack } from 'svelte';
import { browser } from '$app/env';
import { invalidate } from '$app/navigation';
import { isHttpError, isRedirect } from '@sveltejs/kit';

/**
 * For pages that open at once and fill in their content when it is here.
 *
 * `load` in a `+page.ts` returns `arrive(…)`. On the server, and while the browser takes over that
 * page, it waits, so that the HTML has everything. After that a press shows the page at once, with
 * `coming` on its way, and with `here` if people saw the same page before. The page reads both
 * through `arriving()`.
 */
export type Arrival<T> = { key: string; here?: T; coming?: Promise<T> };

/** For `depends` in such a `load`. Invalidating it loads the content again, without the server's part. */
export const arrivals = 'page:arrivals';

let started = false;
/** Called once the first page works in the browser. */
export const startArriving = () => void (started = true);

/** What people saw since they opened the site. Only in the browser: the server works for everyone. */
// eslint-disable-next-line svelte/prefer-svelte-reactivity -- nothing on the page depends on it
const kept = new Map<string, unknown>();
const mostKept = 40;
function keep(key: string, value: unknown) {
	kept.delete(key);
	kept.set(key, value);
	if (kept.size > mostKept) kept.delete(kept.keys().next().value!);
}
/** After a change, so that nobody sees the old content first. `start`: only keys that begin with it. */
export function forgetArrivals(start = '') {
	for (const key of kept.keys()) if (key.startsWith(start)) kept.delete(key);
}

/** An answer that is an error or leads elsewhere. The next `load` throws it, so that SvelteKit handles it. */
let refused: { key: string; reason: unknown } | undefined;

/** `key` names the content: the same key must always ask for the same. */
export async function arrive<T>(key: string, read: () => Promise<T>): Promise<Arrival<T>> {
	if (refused?.key === key) {
		const { reason } = refused;
		refused = undefined;
		throw reason;
	}
	if (!browser) return { key, here: await read() };
	if (!started) {
		const here = await read();
		keep(key, here);
		return { key, here };
	}
	const coming = read();
	// The page may never look at it, such as when the mouse only passed over a link.
	coming.catch(() => {});
	return { key, here: kept.get(key) as T | undefined, coming };
}

/** Not `pending++`: an effect that also reads what it writes never comes to rest. */
let count = 0;
let pending = $state(0);
/** Something that a page needs is on its way. */
export const isArriving = () => pending > 0;

/** Not a lost connection or a broken server, which say nothing about the content. */
const isAnswer = (reason: unknown) => isRedirect(reason) || isHttpError(reason, 404);

/**
 * Call it while the page is being created. `arrival`: what its `load` returned.
 * `busy`: people are doing something with content that they saw before, such as looking at one
 * photo. What is new then waits for their next visit, or other photos would be in those places.
 */
export function arriving<T>(arrival: () => Arrival<T>, busy = () => false) {
	let came = $state.raw<{ of: Arrival<T>; value: T }>();

	$effect.pre(() => {
		const of = arrival();
		if (!of.coming) return;
		let left = false;
		const stop = () => {
			if (!left) pending = --count;
			left = true;
		};
		pending = ++count;
		of.coming.then(
			(value) => {
				if (left) return;
				// The same content stays the same object, so that nothing on the page starts again.
				const same = of.here && JSON.stringify(of.here) === JSON.stringify(value);
				const content = same ? of.here! : value;
				keep(of.key, content);
				if (!of.here || !untrack(busy)) came = { of, value: content };
				stop();
			},
			(reason: unknown) => {
				if (left) return;
				stop();
				// What is on the page is better than an error in its place.
				if (of.here && !isAnswer(reason)) return;
				kept.delete(of.key);
				refused = { key: of.key, reason };
				void invalidate(arrivals);
			}
		);
		return stop;
	});

	const current = $derived.by(() => {
		const of = arrival();
		return came?.of === of ? came.value : of.here;
	});
	let before: T | undefined;
	const last = $derived.by(() => (before = current ?? before));

	return {
		/** Undefined while it is on its way. */
		get current() {
			return current;
		},
		/** The same, but what the page had before stays until then. */
		get last() {
			return last;
		}
	};
}
