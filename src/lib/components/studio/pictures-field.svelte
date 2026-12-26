<script lang="ts">
	import ImageIcon from '@lucide/svelte/icons/image';
	import ImageUpIcon from '@lucide/svelte/icons/image-up';
	import ShuffleIcon from '@lucide/svelte/icons/shuffle';
	import TrashIcon from '@lucide/svelte/icons/trash';
	import { createApi } from '#lib/api.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { photoFiles, photoType } from '#lib/photo-type.js';
	import { coverSide, logoSide } from '#lib/picture-sizes.js';
	import type { StudioAlbum } from './types';

	type Props = { album: StudioAlbum; disabled: boolean; onchange: () => Promise<unknown> };
	let { album, disabled, onchange }: Props = $props();

	type Which = 'cover' | 'logo';
	let inputs = $state<Partial<Record<Which, HTMLInputElement>>>({});
	let busy = $state(false);
	let problem = $state<Partial<Record<Which, string>>>({});

	const sizes = {
		cover: [coverSide, 'image/jpeg'],
		// PNG, so that the logo can be see-through.
		logo: [logoSide, 'image/png']
	} as const;
	const route = () => createApi(location.origin).v1.albums({ album: album.id });

	async function change(which: Which, work: () => Promise<boolean>) {
		busy = true;
		problem = {};
		try {
			if (!(await work())) problem = { [which]: m.save_failed() };
			else await onchange();
		} catch {
			problem = { [which]: m.save_failed() };
		}
		busy = false;
	}

	async function choose(which: Which, event: Event & { currentTarget: HTMLInputElement }) {
		const [file] = event.currentTarget.files ?? [];
		event.currentTarget.value = '';
		if (!file) return;
		await change(which, async () => {
			const [side, type] = sizes[which];
			const { smallPicture } = await import('#lib/prepare-photo.js');
			const known = photoType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
			const small = known && (await smallPicture(file, side, type).catch(() => undefined));
			if (!small) {
				// After `change` is done with it.
				queueMicrotask(() => (problem = { [which]: m.album_picture_unreadable() }));
				return true;
			}
			const { ok } = await fetch(`/api/v1/albums/${album.id}/${which}`, {
				method: 'PUT',
				body: small
			});
			return ok;
		});
	}
	const shuffle = () =>
		change('cover', async () => !(await route().patch({ cover: 'random' })).error);
	const removeLogo = () => change('logo', async () => !(await route().logo.delete()).error);
</script>

{#snippet chooser(which: Which)}
	<Button
		variant="outline"
		size="sm"
		class="bg-transparent"
		disabled={busy}
		onclick={() => inputs[which]?.click()}
	>
		<ImageUpIcon data-icon="inline-start" />
		{m.album_picture_choose()}
	</Button>
	<input
		bind:this={inputs[which]}
		type="file"
		accept={photoFiles}
		hidden
		onchange={(event) => choose(which, event)}
	/>
{/snippet}

<div class="grid grid-cols-2 items-start gap-4">
	<Field.Field data-invalid={Boolean(problem.cover)}>
		<Field.Title>{m.album_cover()}</Field.Title>
		<div class="flex aspect-3/2 items-center justify-center overflow-hidden rounded-xl bg-muted">
			{#if album.coverUrl}
				<img src={album.coverUrl} alt="" class="size-full object-cover" />
			{:else}
				<ImageIcon class="size-6 text-muted-foreground" />
			{/if}
		</div>
		{#if !disabled}
			<div class="flex flex-wrap gap-2">
				{@render chooser('cover')}
				{#if album.photos > 1}
					<Button
						variant="outline"
						size="sm"
						class="bg-transparent"
						disabled={busy}
						onclick={shuffle}
					>
						<ShuffleIcon data-icon="inline-start" />
						{m.album_cover_random()}
					</Button>
				{/if}
			</div>
		{/if}
		{#if problem.cover}
			<Field.Error>{problem.cover}</Field.Error>
		{:else if !album.coverUrl}
			<Field.Description>{m.album_cover_hint()}</Field.Description>
		{/if}
	</Field.Field>
	<Field.Field data-invalid={Boolean(problem.logo)}>
		<Field.Title>{m.album_logo()}</Field.Title>
		<div
			class={[
				'flex aspect-3/2 items-center justify-center overflow-hidden rounded-xl border p-3',
				album.logoUrl && 'bg-white'
			]}
		>
			{#if album.logoUrl}
				<img src={album.logoUrl} alt="" class="size-full object-contain" />
			{:else}
				<span class="text-sm text-muted-foreground">{m.album_logo_none()}</span>
			{/if}
		</div>
		{#if !disabled}
			<div class="flex flex-wrap gap-2">
				{@render chooser('logo')}
				{#if album.logoUrl}
					<Button
						variant="outline"
						size="sm"
						class="bg-transparent"
						disabled={busy}
						onclick={removeLogo}
					>
						<TrashIcon data-icon="inline-start" />
						{m.photos_delete()}
					</Button>
				{/if}
			</div>
		{/if}
		{#if problem.logo}<Field.Error>{problem.logo}</Field.Error>{/if}
	</Field.Field>
</div>
