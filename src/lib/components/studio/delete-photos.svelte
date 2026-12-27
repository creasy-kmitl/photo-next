<script lang="ts">
	import TrashIcon from '@lucide/svelte/icons/trash';
	import XIcon from '@lucide/svelte/icons/x';
	import shredding from '#lib/assets/shredding.svg';
	import shreddingStill from '#lib/assets/shredding-still.svg';
	import MovingPicture from '#lib/components/moving-picture.svelte';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { showNumber } from './format';

	type Props = {
		/** How many photos people are asked about. Closed while there are none. */
		count: number;
		busy: boolean;
		onconfirm: () => void;
		oncancel: () => void;
		/** Where the focus goes once it is closed. False leaves that to the dialog. */
		onclosed: () => boolean;
	};
	let { count, busy, onconfirm, oncancel, onclosed }: Props = $props();

	/** The number stays while the dialog fades away. */
	let shown = $state(0);
	$effect.pre(() => {
		if (count) shown = count;
	});
</script>

<AlertDialog.Root bind:open={() => count > 0, (open) => !open && !busy && oncancel()}>
	<AlertDialog.Content
		class="max-h-dvh overflow-x-hidden overflow-y-auto"
		onCloseAutoFocus={(event: Event) => onclosed() && event.preventDefault()}
	>
		<!-- As wide as the dialog, up to its edges. -->
		<div class="-mx-6 -mt-6">
			<MovingPicture
				picture={{ moving: shredding, still: shreddingStill }}
				class="aspect-480/230 w-full"
			/>
		</div>
		<AlertDialog.Header>
			<AlertDialog.Title>
				{m.photos_delete_title({ count: shown, text: showNumber(shown) })}
			</AlertDialog.Title>
			<AlertDialog.Description>{m.photos_delete_what()}</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer class="sm:grid sm:grid-cols-2 sm:gap-3">
			<AlertDialog.Cancel disabled={busy}>
				<XIcon data-icon="inline-start" />
				{m.cancel()}
			</AlertDialog.Cancel>
			<AlertDialog.Action variant="destructive" disabled={busy} onclick={onconfirm}>
				<TrashIcon data-icon="inline-start" />
				{m.photos_delete()}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
