<script lang="ts">
	import { createApi } from '#lib/api.js';
	import { Progress } from '#lib/components/ui/progress/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { uploads } from '#lib/uploads.svelte.js';
	import { showSize } from './format';
	import type { Space } from './types';

	/** `photos`: how many the album has. The space is asked for again when that changes. */
	let { album, photos }: { album: string; photos: number } = $props();

	let space = $state.raw<Space>();
	$effect(() => {
		void photos;
		// Not after every single photo.
		if (uploads.busy) return;
		let old = false;
		createApi(location.origin)
			.internal.albums({ album })
			.storage.get()
			.then(({ data }) => {
				if (data && !old) space = data;
			})
			.catch(() => undefined);
		return () => (old = true);
	});
	const free = $derived(
		space?.total == null || space.used === null ? undefined : Math.max(0, space.total - space.used)
	);
</script>

<!-- Takes its place before the numbers are here. -->
<div class="flex min-h-18 flex-col gap-2 text-sm">
	<span class="font-medium">{m.storage_title()}</span>
	{#if space}
		{#if free !== undefined && space.total}
			<Progress
				value={((space.total - free) / space.total) * 100}
				class="h-2"
				aria-label={m.storage_title()}
			/>
			<p
				class={[
					'tabular-nums',
					free < space.total / 20 ? 'text-destructive' : 'text-muted-foreground'
				]}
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
	{/if}
</div>
