<script lang="ts">
	import HouseIcon from '@lucide/svelte/icons/house';
	import ImagesIcon from '@lucide/svelte/icons/images';
	import TrashIcon from '@lucide/svelte/icons/trash';
	import XIcon from '@lucide/svelte/icons/x';
	import { resolve } from '$app/paths';
	import { createApi } from '#lib/api.js';
	import lightsOut from '#lib/assets/lights-out.svg';
	import lightsOutStill from '#lib/assets/lights-out-still.svg';
	import nameless from '#lib/assets/nameless.svg';
	import namelessStill from '#lib/assets/nameless-still.svg';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import MovingPicture from '#lib/components/moving-picture.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import type { Me } from '#lib/me.js';
	import { m } from '#lib/paraglide/messages.js';

	type Props = {
		user: Me;
		/** What to type. */
		word: string;
		/** What keeps photos in this person's own storage. */
		storage: { albums: number; inUse: boolean };
		/** Whether there are photos of theirs that stay. */
		photos: boolean;
	};
	let { user, word, storage, photos }: Props = $props();
	const id = $props.id();

	const blocked = $derived(
		user.role === 'super_admin'
			? m.account_delete_super_admin()
			: storage.albums
				? m.account_delete_storage({ count: storage.albums })
				: storage.inUse && m.account_delete_storage_photos()
	);

	let open = $state(false);
	let typed = $state('');
	let tried = $state(false);
	let busy = $state(false);
	let failed = $state(false);
	let gone = $state(false);
	const same = $derived(typed.trim() === word);
	const problem = $derived(
		failed ? m.account_delete_failed() : tried && !same ? m.account_delete_wrong() : undefined
	);

	async function remove(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		failed = false;
		if (!same || busy) return;
		busy = true;
		const { error } = await createApi(location.origin)
			.internal.profile.delete({ confirm: typed.trim() })
			.catch(() => ({ error: true }));
		busy = false;
		if (error) failed = true;
		else gone = true;
	}
	// A full page load, so that nothing of the account is left on the page.
	const goHome = () => location.assign('/');
</script>

<MovingPicture
	picture={{ moving: nameless, still: namelessStill }}
	class="aspect-480/230 w-full rounded-2xl"
/>
<ul class="mt-6 flex list-disc flex-col gap-2 pl-5">
	<li>{m.account_delete_all()}</li>
	{#if photos}<li>{m.account_delete_photos()}</li>{/if}
</ul>
{#if blocked}
	<div class="mt-6 flex flex-col items-start gap-4 rounded-2xl bg-muted p-5">
		<p>{blocked}</p>
		{#if user.role !== 'super_admin' && user.studio}
			<Button
				variant="outline"
				class="bg-background"
				href={resolve('/studio/albums/[[album]]', {})}
			>
				<ImagesIcon data-icon="inline-start" />
				{m.studio()}
			</Button>
		{/if}
	</div>
{:else}
	<Button
		variant="destructive"
		class="mt-6"
		onclick={() => {
			typed = '';
			tried = failed = false;
			open = true;
		}}
	>
		<TrashIcon data-icon="inline-start" />
		{m.account_delete()}
	</Button>
{/if}

<Dialog.Root bind:open onOpenChange={(open) => !open && gone && goHome()}>
	<Dialog.Content
		showCloseButton={false}
		class="max-h-dvh overflow-x-hidden overflow-y-auto sm:max-w-md"
	>
		<form novalidate onsubmit={remove} class="contents">
			<DialogPicture picture={{ moving: lightsOut, still: lightsOutStill }} />
			<Dialog.Header aria-live="polite">
				<Dialog.Title>{gone ? m.account_deleted() : m.account_delete_title()}</Dialog.Title>
				<Dialog.Description>
					{gone ? m.account_deleted_bye() : m.account_delete_forever()}
				</Dialog.Description>
			</Dialog.Header>
			{#if gone}
				<Button onclick={goHome}>
					<HouseIcon data-icon="inline-start" />
					{m.page_home()}
				</Button>
			{:else}
				<Field.Field data-invalid={Boolean(problem)}>
					<Field.Label for={id} class="block wrap-anywhere">
						{m.account_delete_type({ word: `“${word}”` })}
					</Field.Label>
					<!-- 16px on phones, or Safari zooms in. -->
					<Input
						{id}
						bind:value={typed}
						class="text-base md:text-sm"
						autocomplete="off"
						autocapitalize="none"
						spellcheck={false}
						aria-invalid={Boolean(problem)}
					/>
					{#if problem}<Field.Error>{problem}</Field.Error>{/if}
				</Field.Field>
				<div class="grid auto-cols-fr grid-flow-col gap-3">
					<Button variant="outline" onclick={() => (open = false)}>
						<XIcon data-icon="inline-start" />
						{m.cancel()}
					</Button>
					<Button type="submit" variant="destructive" disabled={busy}>
						<ButtonIcon icon={TrashIcon} {busy} />
						{m.account_delete()}
					</Button>
				</div>
			{/if}
		</form>
	</Dialog.Content>
</Dialog.Root>
