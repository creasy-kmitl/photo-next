<script lang="ts">
	import HardDriveIcon from '@lucide/svelte/icons/hard-drive';
	import { createApi } from '#lib/api.js';
	import StorageSpace from '#lib/components/storage-space.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { uploads } from '#lib/uploads.svelte.js';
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
</script>

<!-- Takes its place before the numbers are here. -->
<div class="flex min-h-18 flex-col gap-2 text-sm">
	<span class="flex items-center gap-2 font-medium">
		<HardDriveIcon class="size-4 shrink-0 text-muted-foreground" />{m.storage_title()}
	</span>
	{#if space}
		<StorageSpace {space} label={m.storage_title()} />
	{/if}
</div>
