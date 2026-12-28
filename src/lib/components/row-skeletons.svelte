<script lang="ts">
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';

	/** Empty places for a list of people, albums or settings that is on its way. */
	let { count }: { count: number } = $props();
</script>

<div class="flex flex-col gap-5" aria-hidden="true" data-skeletons>
	{#each { length: count }, index (index)}
		<div class="flex items-center gap-3">
			<Skeleton class="size-11 shrink-0 rounded-md" />
			<div class="flex min-w-0 flex-1 flex-col gap-2">
				<Skeleton class="h-4 w-3/5" />
				<Skeleton class="h-3 w-2/5" />
			</div>
		</div>
	{/each}
</div>
