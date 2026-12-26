<script lang="ts">
	import TrashIcon from '@lucide/svelte/icons/trash';
	import { createApi } from '#lib/api.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { showNumber } from './format';
	import type { StudioAlbum } from './types';

	type Props = { album: StudioAlbum; ondeleted: () => void };
	let { album, ondeleted }: Props = $props();
	const id = $props.id();

	let open = $state(false);
	let typed = $state('');
	let tried = $state(false);
	let busy = $state(false);
	let failed = $state(false);
	const same = $derived(typed.trim() === album.name.trim());
	const problem = $derived(
		failed ? m.album_delete_failed() : tried && !same ? m.album_delete_wrong() : undefined
	);

	async function remove(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		failed = false;
		if (!same || busy) return;
		busy = true;
		const { error } = await createApi(location.origin)
			.internal.albums({ album: album.id })
			.delete({ name: album.name })
			.catch(() => ({ error: true }));
		busy = false;
		if (error) return void (failed = true);
		open = false;
		ondeleted();
	}
</script>

<Dialog.Root
	bind:open
	onOpenChange={() => {
		typed = '';
		tried = failed = false;
	}}
>
	<Dialog.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="destructive" class="self-start">
				<TrashIcon data-icon="inline-start" />
				{m.album_delete()}
			</Button>
		{/snippet}
	</Dialog.Trigger>
	<Dialog.Content>
		<form onsubmit={remove} class="contents">
			<Dialog.Header>
				<Dialog.Title>{m.album_delete_title()}</Dialog.Title>
				<Dialog.Description>
					{m.album_delete_what({ count: showNumber(album.photos) })}
				</Dialog.Description>
			</Dialog.Header>
			<Field.Field data-invalid={Boolean(problem)}>
				<Field.Label for="{id}-name" class="wrap-anywhere">
					{m.album_delete_type({ name: album.name })}
				</Field.Label>
				<Input
					id="{id}-name"
					bind:value={typed}
					autocomplete="off"
					aria-invalid={Boolean(problem)}
				/>
				{#if problem}<Field.Error>{problem}</Field.Error>{/if}
			</Field.Field>
			<Dialog.Footer>
				<Button variant="destructive" type="submit" disabled={busy}>
					<TrashIcon data-icon="inline-start" />
					{m.album_delete()}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
