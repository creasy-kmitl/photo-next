<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import DownloadIcon from '@lucide/svelte/icons/download';
	import { SvelteSet } from 'svelte/reactivity';
	import packing from '#lib/assets/packing.svg';
	import packingStill from '#lib/assets/packing-still.svg';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { mostPhotosInZip } from '#lib/download-photos.js';
	import { m } from '#lib/paraglide/messages.js';

	type Props = {
		open: boolean;
		/** The chosen photos, more than one ZIP can have. */
		places: number[];
		save: (places: number[]) => Promise<boolean>;
		/** Closed after every file was saved. */
		ondone: () => void;
	};
	let { open = $bindable(), places, save, ondone }: Props = $props();

	const files = $derived(
		Array.from({ length: Math.ceil(places.length / mostPhotosInZip) }, (_, index) =>
			places.slice(index * mostPhotosInZip, (index + 1) * mostPhotosInZip)
		)
	);
	const saved = new SvelteSet<number>();
	const busy = new SvelteSet<number>();

	async function press(index: number) {
		busy.add(index);
		if (await save(files[index])) saved.add(index);
		busy.delete(index);
	}
</script>

<!-- A button for each file, because browsers stop or ask about several downloads after one press. -->
<Dialog.Root bind:open onOpenChange={(now) => !now && saved.size === files.length && ondone()}>
	<Dialog.Content class="max-h-dvh overflow-x-hidden overflow-y-auto sm:max-w-sm">
		<DialogPicture picture={{ moving: packing, still: packingStill }} low />
		<Dialog.Header>
			<Dialog.Title>{m.zip_files({ count: files.length })}</Dialog.Title>
			<Dialog.Description>{m.zip_files_hint({ max: mostPhotosInZip })}</Dialog.Description>
		</Dialog.Header>
		<div class="-m-1 grid max-h-[50dvh] gap-2 overflow-y-auto p-1">
			{#each files as file, index (index)}
				<Button
					variant="outline"
					class="h-11 justify-start tabular-nums"
					disabled={busy.has(index)}
					onclick={() => press(index)}
				>
					{#if saved.has(index)}
						<CheckIcon data-icon="inline-start" />
					{:else}
						<DownloadIcon data-icon="inline-start" />
					{/if}
					{m.zip_file({ number: index + 1 })}
					<span class="ml-auto font-normal text-muted-foreground">
						{m.album_photos({ count: file.length, text: String(file.length) })}
					</span>
				</Button>
			{/each}
		</div>
	</Dialog.Content>
</Dialog.Root>
