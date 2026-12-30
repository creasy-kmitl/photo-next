<script lang="ts">
	import LogOutIcon from '@lucide/svelte/icons/log-out';
	import XIcon from '@lucide/svelte/icons/x';
	import { createApi } from '#lib/api.js';
	import farewell from '#lib/assets/farewell.svg';
	import farewellStill from '#lib/assets/farewell-still.svg';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { StudioAlbum } from './types';

	/** For someone who was invited, and does not want to help any more. `me`: their ID. */
	let { album, me, onleft }: { album: StudioAlbum; me: string; onleft: () => void } = $props();

	let open = $state(false);
	let busy = $state(false);
	let failed = $state(false);

	async function leave() {
		if (busy) return;
		busy = true;
		failed = false;
		const { error } = await createApi(location.origin)
			.internal.albums({ album: album.id })
			.helpers({ person: me })
			.delete()
			.catch(() => ({ error: true }));
		busy = false;
		if (error) return void (failed = true);
		open = false;
		onleft();
	}
</script>

<Button
	variant="outline"
	class="self-start bg-transparent"
	onclick={() => {
		failed = false;
		open = true;
	}}
>
	<LogOutIcon data-icon="inline-start" />
	{m.helpers_leave()}
</Button>
<AlertDialog.Root bind:open={() => open, (next) => !busy && (open = next)}>
	<AlertDialog.Content class="max-h-dvh overflow-x-hidden overflow-y-auto">
		<DialogPicture picture={{ moving: farewell, still: farewellStill }} />
		<AlertDialog.Header>
			<AlertDialog.Title>{m.helpers_leave_title()}</AlertDialog.Title>
			<AlertDialog.Description>{m.helpers_leave_what()}</AlertDialog.Description>
		</AlertDialog.Header>
		<div role="alert" class="text-sm text-destructive empty:hidden">
			{failed ? m.person_failed() : ''}
		</div>
		<AlertDialog.Footer class="sm:grid sm:grid-cols-2 sm:gap-3">
			<AlertDialog.Cancel disabled={busy}>
				<XIcon data-icon="inline-start" />
				{m.cancel()}
			</AlertDialog.Cancel>
			<Button variant="destructive" disabled={busy} onclick={leave}>
				<ButtonIcon icon={LogOutIcon} {busy} />
				{m.helpers_leave()}
			</Button>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
