<script lang="ts">
	import DownloadIcon from '@lucide/svelte/icons/download';
	import type { SvelteSet } from 'svelte/reactivity';
	import { Button } from '#lib/components/ui/button/index.js';
	import { downloadPhotos, mostPhotosInZip } from '#lib/download-photos.js';
	import { m } from '#lib/paraglide/messages.js';

	/** `ondone`: the browser has the download now, and shows how far it is. */
	type Props = { album: string; selection: SvelteSet<string>; ondone: () => void };
	let { album, selection, ondone }: Props = $props();

	const tooMany = $derived(selection.size > mostPhotosInZip);

	function download() {
		downloadPhotos(album, [...selection]);
		ondone();
	}
</script>

<!-- The buttons show the number. This is for people who cannot see it change. -->
<p class="sr-only" role="status">
	{m.photos_selected({ count: selection.size })}
	{#if tooMany}{m.photos_too_many({ max: mostPhotosInZip })}{/if}
</p>
<Button
	class="h-11 rounded-album tabular-nums"
	onclick={download}
	disabled={!selection.size || tooMany}
>
	<DownloadIcon data-icon="inline-start" />
	{#if tooMany}
		{m.photos_too_many({ max: mostPhotosInZip })}
	{:else if selection.size}
		<!-- Small phones have no room for the last word. -->
		<span class="max-[389px]:hidden">{m.photos_download({ count: selection.size })}</span>
		<span class="min-[390px]:hidden">{m.photo_download()} {selection.size}</span>
	{:else}
		{m.photo_download()}
	{/if}
</Button>
