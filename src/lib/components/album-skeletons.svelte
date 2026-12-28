<script lang="ts">
	/** Empty places for albums that are on their way, as large as `album-card.svelte`. */
	let { count = 6 }: { count?: number } = $props();
	/** As many as before, so that the page keeps its height, but always enough to see. */
	const shown = $derived(Math.max(3, count));
</script>

<div
	class="grid animate-pulse gap-x-5 gap-y-8 motion-reduce:animate-none sm:grid-cols-2 lg:grid-cols-3"
	aria-hidden="true"
	data-skeletons
>
	{#each { length: shown }, index (index)}
		<div class="flex flex-col gap-3">
			<div class="aspect-3/2 rounded-2xl bg-foreground/8"></div>
			<div class="flex flex-col gap-2.5 px-1 py-1">
				<div class="h-5 w-3/5 rounded-md bg-foreground/8"></div>
				<div class="h-4 w-2/5 rounded-md bg-foreground/8"></div>
			</div>
		</div>
	{/each}
</div>
