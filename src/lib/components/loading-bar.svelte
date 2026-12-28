<script lang="ts">
	import { fade } from 'svelte/transition';
	import { isArriving } from '#lib/arriving.svelte.js';
	import { atOnce, longWait, slowNavigation } from '#lib/slow-navigation.svelte.js';

	// Says that a press worked, for every page that is not there at once. Longer waits show more.
	const page = slowNavigation(() => true, atOnce);
	const content = longWait(isArriving, atOnce);
	const waiting = $derived(page.current || content.current);
</script>

{#if waiting}
	<div
		class="pointer-events-none fixed inset-x-0 top-0 z-60 h-0.75"
		aria-hidden="true"
		data-loading-bar
		out:fade={{ duration: 200 }}
	>
		<div class="bar h-full origin-left bg-primary"></div>
	</div>
{/if}

<style>
	/* Nobody knows how long it takes, so it slows down and never reaches the end. */
	.bar {
		animation: advance 10s cubic-bezier(0.1, 0.7, 0.2, 1) both;
	}
	@keyframes advance {
		from {
			transform: scaleX(0.05);
		}
		to {
			transform: scaleX(0.95);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bar {
			animation: none;
		}
	}
</style>
