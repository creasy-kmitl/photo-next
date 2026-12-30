<script lang="ts">
	import TrashIcon from '@lucide/svelte/icons/trash';
	import XIcon from '@lucide/svelte/icons/x';
	import shredding from '#lib/assets/shredding.svg';
	import shreddingStill from '#lib/assets/shredding-still.svg';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { showNumber } from './format';

	type Props = {
		/** How many photos people are asked about. Closed while there are none. */
		count: number;
		/** How many of the chosen ones stay, because someone else added them. */
		others?: number;
		busy: boolean;
		onconfirm: () => void;
		oncancel: () => void;
		/** Where the focus goes once it is closed. False leaves that to the dialog. */
		onclosed: () => boolean;
	};
	let { count, others = 0, busy, onconfirm, oncancel, onclosed }: Props = $props();

	/** The number stays while the dialog fades away. */
	let shown = $state(0);
	let left = $state(0);
	$effect.pre(() => {
		if (count) [shown, left] = [count, others];
	});
</script>

<AlertDialog.Root bind:open={() => count > 0, (open) => !open && !busy && oncancel()}>
	<AlertDialog.Content
		class="max-h-dvh overflow-x-hidden overflow-y-auto"
		onCloseAutoFocus={(event: Event) => onclosed() && event.preventDefault()}
	>
		<DialogPicture picture={{ moving: shredding, still: shreddingStill }} />
		<AlertDialog.Header>
			<AlertDialog.Title>
				{m.photos_delete_title({ count: shown, text: showNumber(shown) })}
			</AlertDialog.Title>
			<AlertDialog.Description>
				{m.photos_delete_what()}
				{#if left}{m.photos_delete_others({ count: showNumber(left) })}{/if}
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer class="sm:grid sm:grid-cols-2 sm:gap-3">
			<AlertDialog.Cancel disabled={busy}>
				<XIcon data-icon="inline-start" />
				{m.cancel()}
			</AlertDialog.Cancel>
			<AlertDialog.Action variant="destructive" disabled={busy} onclick={onconfirm}>
				<ButtonIcon icon={TrashIcon} {busy} />
				{m.photos_delete()}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
