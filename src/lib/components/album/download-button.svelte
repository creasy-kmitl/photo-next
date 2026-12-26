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

<!-- The button next to it shows the number. This is for people who cannot see it change. -->
<p class="sr-only" role="status">{m.photos_selected({ count: selection.size })}</p>
<Button
	class="h-11 rounded-album tabular-nums"
	onclick={download}
	disabled={downloading || !selection.size}
>
	<DownloadIcon data-icon="inline-start" />
	{downloading
		? m.photos_downloading({ done: started, count: selection.size })
		: m.photo_download()}
</Button>
