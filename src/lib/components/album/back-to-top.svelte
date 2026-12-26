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

	/** Says what it does the first time, long enough to read. After that, the arrow is enough. */
	let labelled = $state(true);
	const introduce = () => {
		if (!labelled) return;
		const timer = setTimeout(() => (labelled = false), 2500);
		return () => clearTimeout(timer);
	};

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
		{@attach introduce}
		class="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 sm:right-6 sm:bottom-6"
	>
		<Button
			variant="outline"
			class="h-11 gap-0 bg-background px-[0.8125rem] shadow-md hover:bg-muted"
			aria-label={m.back_to_top()}
			onclick={goUp}
		>
			<!-- The arrow is at the right, so that it stays in its place while the text goes. -->
			<span
				class={[
					'grid transition-[grid-template-columns,opacity] duration-300 ease-out motion-reduce:transition-none',
					labelled ? 'grid-cols-[1fr]' : 'grid-cols-[0fr] opacity-0'
				]}
			>
				<span class="min-w-0 overflow-hidden">
					<span class="pr-2 pl-1">{m.back_to_top()}</span>
				</span>
			</span>
			<ArrowUpIcon />
		</Button>
	</div>
{/if}
