<script lang="ts">
	import ArrowUpIcon from '@lucide/svelte/icons/arrow-up';
	import { prefersReducedMotion } from 'svelte/motion';
	import { innerHeight, scrollY } from 'svelte/reactivity/window';
	import { fade } from 'svelte/transition';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { topBar } from '#lib/top-bar.svelte.js';

	// Comes and goes with the bar at the top, but only where the way back is long.
	const far = $derived((scrollY.current ?? 0) > (innerHeight.current ?? 0) * 1.5);

	function goUp() {
		scrollTo({ top: 0, behavior: prefersReducedMotion.current ? 'instant' : 'smooth' });
		// This button goes away, so the keyboard goes on from the title and not from down here.
		const title = document.querySelector('h1');
		if (!title) return;
		title.tabIndex = -1;
		title.focus({ preventScroll: true });
	}
</script>

{#if far && !topBar.away}
	<div
		transition:fade={{ duration: 150 }}
		class="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 sm:right-6 sm:bottom-6"
	>
		<Button
			variant="outline"
			class="size-11 bg-background shadow-md hover:bg-muted"
			aria-label={m.back_to_top()}
			onclick={goUp}
		>
			<ArrowUpIcon />
		</Button>
	</div>
{/if}
