<script lang="ts">
	import CopyIcon from '@lucide/svelte/icons/copy';
	import TrashIcon from '@lucide/svelte/icons/trash';
	import XIcon from '@lucide/svelte/icons/x';
	import { createApi } from '#lib/api.js';
	import farewell from '#lib/assets/farewell.svg';
	import farewellStill from '#lib/assets/farewell-still.svg';
	import MovingPicture from '#lib/components/moving-picture.svelte';
	import SteadyLabel from '#lib/components/steady-label.svelte';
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

	let nameText = $state<HTMLElement>();
	let copied = $state(false);
	let copiedTimer: ReturnType<typeof setTimeout> | undefined;
	async function copyName() {
		try {
			await navigator.clipboard.writeText(album.name);
			clearTimeout(copiedTimer);
			copied = true;
			copiedTimer = setTimeout(() => (copied = false), 2500);
		} catch {
			// Some browsers block copying. The name is then chosen, ready to copy by hand.
			if (nameText) getSelection()?.selectAllChildren(nameText);
		}
	}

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
		tried = failed = copied = false;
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
	<Dialog.Content showCloseButton={false} class="max-h-dvh overflow-x-hidden overflow-y-auto">
		<form onsubmit={remove} class="contents">
			<!-- As wide as the dialog, up to its edges. -->
			<div class="-mx-6 -mt-6">
				<MovingPicture
					picture={{ moving: farewell, still: farewellStill }}
					class="aspect-480/230 w-full"
				/>
			</div>
			<Dialog.Header>
				<Dialog.Title>{m.album_delete_title()}</Dialog.Title>
				<Dialog.Description>
					{m.album_delete_what({ count: showNumber(album.photos) })}
				</Dialog.Description>
			</Dialog.Header>
			<div class="flex items-center gap-3 rounded-2xl bg-muted py-2 pr-2 pl-4">
				<span bind:this={nameText} class="min-w-0 flex-1 text-sm font-medium wrap-anywhere">
					{album.name}
				</span>
				<Button variant="outline" size="sm" onclick={copyName}>
					<CopyIcon data-icon="inline-start" />
					<SteadyLabel
						options={[m.album_delete_copy(), m.album_delete_copied()]}
						current={copied ? m.album_delete_copied() : m.album_delete_copy()}
					/>
				</Button>
				<span role="status" class="sr-only">{copied ? m.album_delete_copied() : ''}</span>
			</div>
			<Field.Field data-invalid={Boolean(problem)}>
				<Field.Label for="{id}-name">{m.album_delete_type()}</Field.Label>
				<Input
					id="{id}-name"
					bind:value={typed}
					placeholder={m.album_delete_placeholder({ name: album.name })}
					class="text-ellipsis"
					autocomplete="off"
					aria-invalid={Boolean(problem)}
				/>
				{#if problem}<Field.Error>{problem}</Field.Error>{/if}
			</Field.Field>
			<div class="grid auto-cols-fr grid-flow-col gap-3">
				<Dialog.Close>
					{#snippet child({ props })}
						<Button {...props} type="button" variant="outline">
							<XIcon data-icon="inline-start" />
							{m.photo_close()}
						</Button>
					{/snippet}
				</Dialog.Close>
				<Button variant="destructive" type="submit" disabled={busy}>
					<TrashIcon data-icon="inline-start" />
					{m.album_delete()}
				</Button>
			</div>
		</form>
	</Dialog.Content>
</Dialog.Root>
