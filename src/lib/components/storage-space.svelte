<script lang="ts">
	import { Progress } from '#lib/components/ui/progress/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { showSize } from './studio/format';

	/** In bytes. `photos` are those that this site keeps there. */
	type Space = { photos: number; used: number | null; total: number | null };
	let { space, label }: { space: Space; label: string } = $props();

	const free = $derived(
		space.total === null || space.used === null ? undefined : Math.max(0, space.total - space.used)
	);
</script>

{#if free !== undefined && space.total}
	<Progress value={((space.total - free) / space.total) * 100} class="h-2" aria-label={label} />
	<p
		class={['tabular-nums', free < space.total / 20 ? 'text-destructive' : 'text-muted-foreground']}
	>
		{m.storage_left({ free: showSize(free), total: showSize(space.total) })}
	</p>
{/if}
<p class="text-muted-foreground tabular-nums">
	{m.storage_photos({ photos: showSize(space.photos) })}
	{#if space.used !== null}
		· {m.storage_other({ other: showSize(Math.max(0, space.used - space.photos)) })}
	{/if}
</p>
