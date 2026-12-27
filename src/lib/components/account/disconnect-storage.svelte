<script lang="ts">
	import UnlinkIcon from '@lucide/svelte/icons/unlink';
	import XIcon from '@lucide/svelte/icons/x';
	import { enhance, type SubmitFunction } from '$app/forms';
	import disconnecting from '#lib/assets/disconnecting.svg';
	import disconnectingStill from '#lib/assets/disconnecting-still.svg';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';

	/** `disabled`: albums or photos still need this storage. `reason` is the id of the text that says so. */
	let { disabled, reason }: { disabled: boolean; reason?: string } = $props();

	let open = $state(false);
	let busy = $state(false);
	let failed = $state(false);

	const submit: SubmitFunction = () => {
		busy = true;
		failed = false;
		return async ({ result, update }) => {
			failed = result.type === 'failure' || result.type === 'error';
			// An error would replace the whole page. The text in the dialog is enough.
			if (result.type !== 'error') await update();
			busy = false;
			if (!failed) open = false;
		};
	};
</script>

<AlertDialog.Root
	bind:open={() => open, (now) => !busy && (open = now)}
	onOpenChange={() => (failed = false)}
>
	<AlertDialog.Trigger {disabled}>
		{#snippet child({ props })}
			<Button {...props} variant="outline" size="sm" aria-describedby={reason}>
				<UnlinkIcon data-icon="inline-start" />
				{m.storage_disconnect()}
			</Button>
		{/snippet}
	</AlertDialog.Trigger>
	<AlertDialog.Content class="max-h-dvh overflow-x-hidden overflow-y-auto">
		<form method="POST" action="?/disconnect" class="contents" {@attach enhance(submit)}>
			<DialogPicture picture={{ moving: disconnecting, still: disconnectingStill }} />
			<AlertDialog.Header>
				<AlertDialog.Title>{m.storage_disconnect_title({ name: 'Creasy File' })}</AlertDialog.Title>
				<AlertDialog.Description>{m.storage_disconnect_what()}</AlertDialog.Description>
			</AlertDialog.Header>
			<div role="alert" class="text-sm text-destructive empty:hidden">
				{failed ? m.storage_disconnect_failed() : ''}
			</div>
			<AlertDialog.Footer class="sm:grid sm:grid-cols-2 sm:gap-3">
				<AlertDialog.Cancel type="button" disabled={busy}>
					<XIcon data-icon="inline-start" />
					{m.cancel()}
				</AlertDialog.Cancel>
				<Button type="submit" variant="destructive" disabled={busy}>
					<UnlinkIcon data-icon="inline-start" />
					{m.storage_disconnect()}
				</Button>
			</AlertDialog.Footer>
		</form>
	</AlertDialog.Content>
</AlertDialog.Root>
