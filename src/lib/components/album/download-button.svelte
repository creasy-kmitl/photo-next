<script lang="ts">
	import DownloadIcon from '@lucide/svelte/icons/download';
	import type { AlbumPhotos } from '#lib/album-photos.svelte.js';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { downloadPhotos, mostPhotosInZip } from '#lib/download-photos.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { PhotoSelection } from '#lib/photo-selection.js';
	import DownloadDialog from './download-dialog.svelte';

	type Props = {
		album: string;
		photos: AlbumPhotos;
		selection: PhotoSelection;
		/** The browser has every download now, and shows how far they are. */
		ondone: () => void;
		onfail: () => void;
	};
	let { album, photos, selection, ondone, onfail }: Props = $props();

	const count = $derived(
		new Intl.NumberFormat(getLocale() === 'th' ? 'th-TH' : 'en-GB').format(selection.size)
	);
	let busy = $state(false);
	let severalFiles = $state(false);

	/** Whether the browser has the download now. */
	async function save(places: number[]) {
		const ids = await photos.ids(places);
		if (ids) downloadPhotos(album, ids);
		else onfail();
		return Boolean(ids);
	}
	export async function download() {
		if (selection.size > mostPhotosInZip) return void (severalFiles = true);
		busy = true;
		const saved = await save(selection.places);
		busy = false;
		if (saved) ondone();
	}
</script>

<!-- The buttons show the number. This is for people who cannot see it change. -->
<p class="sr-only" role="status">{m.photos_selected({ count })}</p>
<Button
	class="h-11 rounded-album tabular-nums"
	onclick={download}
	disabled={!selection.size || busy}
>
	<ButtonIcon icon={DownloadIcon} {busy} />
	{#if selection.size}
		<!-- Small phones have no room for the last word. -->
		<span class="max-[389px]:hidden">{m.photos_download({ count })}</span>
		<span class="min-[390px]:hidden">{m.photo_download()} {count}</span>
	{:else}
		{m.photo_download()}
	{/if}
</Button>
{#if severalFiles}
	<DownloadDialog bind:open={severalFiles} places={selection.places} {save} {ondone} />
{/if}
