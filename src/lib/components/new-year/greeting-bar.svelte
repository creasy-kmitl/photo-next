<script lang="ts">
	import PauseIcon from '@lucide/svelte/icons/pause';
	import PlayIcon from '@lucide/svelte/icons/play';
	import { Button } from '#lib/components/ui/button/index.js';
	import { newYear } from '#lib/new-year/when.js';
	import { m } from '#lib/paraglide/messages.js';

	/** `paused`: the bar stands still, and so do the fireworks behind the page. */
	let { paused = $bindable(false) }: { paused?: boolean } = $props();

	const greeting = m.new_year_greeting({ year: newYear });
	// Enough for the widest screens. The second half follows the first without a seam.
	const times = Array.from({ length: 12 }, (_, index) => index);
	/** A small firework of tiles. */
	const tiles = [
		[0, 0],
		[8, 0],
		[4, 4],
		[0, 8],
		[8, 8]
	];
</script>

<div
	data-new-year-bar
	class="relative z-50 flex h-11 shrink-0 items-center overflow-hidden bg-primary font-semibold text-foreground"
>
	<p class="sr-only">{greeting}</p>
	<div class={['track flex w-max shrink-0', paused && 'paused']} aria-hidden="true">
		{#each [0, 1] as half (half)}
			<div class="flex shrink-0">
				{#each times as time (time)}
					<span class="flex items-center gap-18 pr-18 whitespace-nowrap">
						{greeting}
						<svg viewBox="0 0 11 11" class="size-3.5 fill-current">
							{#each tiles as [x, y] (`${x} ${y}`)}
								<rect {x} {y} width="3" height="3" rx="0.9" />
							{/each}
						</svg>
					</span>
				{/each}
			</div>
		{/each}
	</div>
	<!-- People who ask for less motion have nothing here that moves. -->
	<div
		class="absolute inset-y-0 right-0 flex items-center bg-primary px-1 motion-reduce:hidden sm:px-2"
	>
		<Button
			variant="ghost"
			size="icon"
			class="hover:bg-foreground/10"
			aria-label={paused ? m.new_year_play() : m.new_year_pause()}
			onclick={() => (paused = !paused)}
		>
			{#if paused}<PlayIcon />{:else}<PauseIcon />{/if}
		</Button>
	</div>
</div>

<style>
	@media (prefers-reduced-motion: no-preference) {
		.track {
			animation: pass 90s linear infinite;
		}
	}
	.paused {
		animation-play-state: paused;
	}
	@keyframes pass {
		to {
			translate: -50% 0;
		}
	}
</style>
