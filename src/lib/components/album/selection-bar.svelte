<script lang="ts">
	import DownloadIcon from '@lucide/svelte/icons/download';
	import type { SvelteSet } from 'svelte/reactivity';
	import { Button } from '#lib/components/ui/button/index.js';
	import { downloadPhotos } from '#lib/download-photos.js';
	import { m } from '#lib/paraglide/messages.js';

	/** `ondone`: every chosen photo has been sent to the browser. */
	type Props = { selection: SvelteSet<string>; downloading: boolean; ondone: () => void };
	let { selection, downloading = $bindable(), ondone }: Props = $props();

	let started = $state(0);

	async function download() {
		downloading = true;
		await downloadPhotos([...selection], (count) => (started = count));
		downloading = false;
		ondone();
	}
</script>

<!-- The button above the photos shows the number. This is for people who cannot see it change. -->
<p class="sr-only" role="status">{m.photos_selected({ count: selection.size })}</p>
{#if selection.size}
	<div
		class="fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-3"
	>
		<Button size="lg" class="h-11 shadow-lg" onclick={download} disabled={downloading}>
			<DownloadIcon data-icon="inline-start" />
			{downloading
				? m.photos_downloading({ done: started, count: selection.size })
				: m.photo_download()}
		</Button>
	</div>
{/if}
