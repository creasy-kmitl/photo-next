<script lang="ts">
	import DownloadIcon from '@lucide/svelte/icons/download';
	import XIcon from '@lucide/svelte/icons/x';
	import type { SvelteSet } from 'svelte/reactivity';
	import { Button } from '#lib/components/ui/button/index.js';
	import { downloadPhotos } from '#lib/download-photos.js';
	import { m } from '#lib/paraglide/messages.js';

	let { selection, onclose }: { selection: SvelteSet<string>; onclose: () => void } = $props();

	let done = $state<number>();

	async function download() {
		done = 0;
		await downloadPhotos([...selection], (count) => (done = count));
		onclose();
	}
</script>

<div
	class="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-xl items-center gap-3 rounded-3xl border bg-popover p-3 shadow-lg"
>
	<p class="min-w-0 flex-1 pl-2 text-sm" role="status">
		{done === undefined
			? m.photos_selected({ count: selection.size })
			: m.photos_downloading({ done, count: selection.size })}
	</p>
	<div class="grid auto-cols-fr grid-flow-col gap-3">
		<Button variant="outline" onclick={onclose} disabled={done !== undefined}>
			<XIcon data-icon="inline-start" />
			{m.photos_cancel()}
		</Button>
		<Button onclick={download} disabled={!selection.size || done !== undefined}>
			<DownloadIcon data-icon="inline-start" />
			{m.photo_download()}
		</Button>
	</div>
</div>
