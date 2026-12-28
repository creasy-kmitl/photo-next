<script lang="ts">
	import type { PhotoLayout } from '#lib/photo-layout.js';

	/** Empty places for photos that are on their way, where `photo-grid.svelte` will put them. */
	type Props = { count: number; layout: PhotoLayout };
	let { count, layout }: Props = $props();

	/** Enough to fill a screen. */
	const shown = $derived(Math.min(count, 30));
	/** Width divided by height, mixed like in a real album. */
	const ratios = [3 / 2, 2 / 3, 3 / 2, 3 / 2, 4 / 3];
	const columns = $derived(
		[0, 1, 2].map((column) =>
			Array.from({ length: Math.ceil((shown - column) / 3) }, (_, row) => {
				return ratios[(row + column * 2) % ratios.length];
			})
		)
	);
</script>

<div class="@container" aria-hidden="true" data-skeletons>
	{#if layout === 'grid'}
		<div
			class="grid animate-pulse grid-cols-3 gap-2.5 motion-reduce:animate-none @min-[40rem]:grid-cols-5 @min-[40rem]:gap-3.5"
		>
			{#each { length: shown }, index (index)}
				<div class="aspect-square rounded-album bg-foreground/8"></div>
			{/each}
		</div>
	{:else}
		<div
			class="grid animate-pulse grid-cols-2 items-start gap-2.5 motion-reduce:animate-none @min-[40rem]:grid-cols-3 @min-[40rem]:gap-3.5"
		>
			{#each columns as column, index (index)}
				<div
					class={[
						'flex flex-col gap-2.5 @min-[40rem]:gap-3.5',
						index === 2 && '@max-[40rem]:hidden'
					]}
				>
					{#each column as ratio, row (row)}
						<div class="rounded-album bg-foreground/8" style:aspect-ratio={ratio}></div>
					{/each}
				</div>
			{/each}
		</div>
	{/if}
</div>
