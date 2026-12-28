<script lang="ts">
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
</script>

<!-- Empty places for photos that are on their way, as large as in `photo-bench.svelte`. -->
<div
	class="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2 px-4 pt-1"
	aria-hidden="true"
	data-skeletons
>
	{#each { length: 40 }, index (index)}
		<Skeleton class="aspect-square rounded-lg" />
	{/each}
</div>
