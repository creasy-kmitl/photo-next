<script lang="ts">
	import { onMount } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { page } from '$app/state';
	import { midnight, newYearAt, previewSeconds } from '#lib/new-year/when.js';
	import GreetingBar from './greeting-bar.svelte';

	/** The countdown on the last evening, and after it the bar on top and the fireworks. */

	/** Whether they skipped it, for this visit. A browser may keep nothing at all, which is fine. */
	const skippedKey = 'new-year-skipped';
	function skippedBefore() {
		try {
			return sessionStorage.getItem(skippedKey) !== null;
		} catch {
			return false;
		}
	}
	/** Milliseconds between the device's clock and the one of the party, which differ in a preview. */
	let ahead = 0;
	const seconds = () => (Date.now() + ahead - midnight()) / 1000;

	let part = $state<ReturnType<typeof newYearAt>>();
	let skipped = $state(false);
	let paused = $state(false);

	// The studio is a tool that fills the screen to the pixel, and people are at work there.
	const atWork = $derived(Boolean(page.route.id?.startsWith('/studio')));

	const loadCountdown = () => import('./countdown.svelte');
	const loadFireworks = () => import('./page-fireworks.svelte');

	onMount(() => {
		const preview = previewSeconds(location.search);
		if (preview !== undefined) ahead = midnight() - preview * 1000 - Date.now();
		skipped = preview === undefined ? skippedBefore() : preview === 0;

		let timer: ReturnType<typeof setTimeout>;
		const look = () => {
			clearTimeout(timer);
			part = newYearAt(Date.now() + ahead);
			document.documentElement.toggleAttribute('data-new-year', part.bar);
			if (part.soon && !skipped) void loadCountdown().catch(() => {});
			// Not all at once: a device that slept, or whose clock was set, would be late.
			if (part.next) timer = setTimeout(look, Math.min(part.next, 30_000));
		};
		look();
		document.addEventListener('visibilitychange', look);
		return () => {
			clearTimeout(timer);
			document.removeEventListener('visibilitychange', look);
		};
	});

	function close() {
		skipped = true;
		// Not after a preview, which has a clock of its own.
		if (ahead) return;
		try {
			sessionStorage.setItem(skippedKey, '');
		} catch {
			// It would come back after a reload in the same minute.
		}
	}
</script>

{#if !atWork}
	<GreetingBar bind:paused />
	{#if part?.fireworks && !prefersReducedMotion.current}
		{#await loadFireworks() then { default: PageFireworks }}
			<PageFireworks {paused} />
		{:catch}
			<!-- Without them the page works just as well. -->
		{/await}
	{/if}
{/if}

{#if part?.counting && !skipped}
	{#await loadCountdown() then { default: Countdown }}
		<Countdown {seconds} onclose={close} />
	{:catch}
		<!-- No connection. The new year comes without it. -->
	{/await}
{/if}
