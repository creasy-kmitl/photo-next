<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import EyeIcon from '@lucide/svelte/icons/eye';
	import LanguagesIcon from '@lucide/svelte/icons/languages';
	import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
	import { untrack } from 'svelte';
	import { beforeNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { localized } from '#lib/localized.js';
	import { m } from '#lib/paraglide/messages.js';
	import { AlbumDraft } from './album-draft.svelte';
	import DateField from './date-field.svelte';
	import DeleteAlbum from './delete-album.svelte';
	import PicturesField from './pictures-field.svelte';
	import SlugField from './slug-field.svelte';
	import StorageMeter from './storage-meter.svelte';
	import TagsField from './tags-field.svelte';
	import type { Category, StudioAlbum, Visibility } from './types';
	import VisibilityMenu from './visibility-menu.svelte';

	/** Make a new one for every album: what is typed belongs to this one. */
	type Props = {
		album: StudioAlbum;
		categories: Category[];
		isAdmin: boolean;
		/** Loads the album again. */
		onchange: () => Promise<unknown>;
		ondeleted: () => void;
	};
	let { album, categories, isAdmin, onchange, ondeleted }: Props = $props();
	const id = $props.id();

	const draft = untrack(() => {
		// While this one goes away, the page has the next album already.
		let mine = album;
		return new AlbumDraft(
			() => (album?.id === mine.id ? (mine = album) : mine),
			() => onchange()
		);
	});
	const text = (key: 'name' | 'nameEn' | 'description' | 'descriptionEn') => ({
		get: () => draft.get(key),
		set: (value: string) => draft.set(key, value)
	});
	const name = text('name');
	const nameEn = text('nameEn');
	const description = text('description');
	const descriptionEn = text('descriptionEn');
	let showEnglish = $state(false);
	const english = $derived(
		showEnglish || Boolean(draft.get('nameEn') || draft.get('descriptionEn'))
	);
	const disabled = $derived(!isAdmin);
	const chosen = $derived(categories.find(({ slug }) => slug === draft.get('category')));

	// Saves by itself, a moment after the last change.
	$effect(() => {
		if (!draft.changed || draft.saving || draft.failed) return;
		void draft.changes;
		const timer = setTimeout(() => void draft.save(), 900);
		return () => clearTimeout(timer);
	});
	beforeNavigate(() => void draft.save());

	let nameInput = $state<HTMLInputElement | null>(null);
	/** For an album that was just made. */
	export const typeName = () => {
		nameInput?.focus();
		nameInput?.select();
	};
</script>

<svelte:window onpagehide={() => void draft.save()} />

<div class="flex flex-col gap-6 p-4 pb-32">
	<div class="flex flex-col gap-2">
		<div class="grid auto-cols-fr grid-flow-col gap-3">
			<VisibilityMenu
				value={album.visibility}
				{disabled}
				onchoose={(value: Visibility) => void draft.show(value)}
			/>
			<Button
				href={resolve('/album/[album]', { album: album.slug })}
				variant="outline"
				class="bg-transparent"
			>
				<EyeIcon data-icon="inline-start" />
				{m.studio_view()}
			</Button>
		</div>
		{#if isAdmin}
			<!-- One line, whatever it says. -->
			<div role="status" class="flex h-6 items-center gap-1 text-xs text-muted-foreground">
				{#if draft.failed}
					<span class="text-destructive">{m.save_failed()}</span>
					{#if draft.changed}
						<Button variant="ghost" size="xs" onclick={() => void draft.save()}>
							<RotateCwIcon data-icon="inline-start" />
							{m.error_retry()}
						</Button>
					{/if}
				{:else if draft.saving}
					{m.save_running()}
				{:else if draft.changed}
					{m.save_waiting()}
				{:else}
					<CheckIcon class="size-3.5" />
					{m.save_done()}
				{/if}
			</div>
		{/if}
	</div>

	<Field.Group class="gap-5">
		<Field.Field data-invalid={draft.nameMissing} data-disabled={disabled}>
			<Field.Label for="{id}-name">{m.album_name()}</Field.Label>
			<Input
				bind:ref={nameInput}
				id="{id}-name"
				bind:value={name.get, name.set}
				maxlength={120}
				autocomplete="off"
				{disabled}
				aria-invalid={draft.nameMissing}
				placeholder={m.album_name_example()}
			/>
			{#if draft.nameMissing}<Field.Error>{m.album_name_missing()}</Field.Error>{/if}
		</Field.Field>
		{#if english}
			<Field.Field data-disabled={disabled}>
				<Field.Label for="{id}-name-en">{m.album_name_en()}</Field.Label>
				<Input
					id="{id}-name-en"
					bind:value={nameEn.get, nameEn.set}
					maxlength={120}
					autocomplete="off"
					{disabled}
				/>
			</Field.Field>
		{/if}
		<SlugField draft={draft.slug} {disabled} onsave={() => void draft.saveSlug()} />
		<div class="grid gap-5 sm:grid-cols-2">
			<Field.Field data-disabled={disabled}>
				<Field.Label for="{id}-date">{m.album_date()}</Field.Label>
				<DateField
					id="{id}-date"
					value={draft.get('date')}
					{disabled}
					onchange={(value: string) => draft.set('date', value)}
				/>
			</Field.Field>
			<Field.Field data-disabled={disabled}>
				<Field.Label for="{id}-category">{m.albums_category()}</Field.Label>
				<Select.Root
					type="single"
					{disabled}
					bind:value={() => draft.get('category'), (value) => draft.set('category', value)}
				>
					<Select.Trigger id="{id}-category" class="w-full">
						<span class={['truncate', !chosen && 'text-muted-foreground']}>
							{chosen ? localized(chosen.name, chosen.nameEn) : m.album_category_pick()}
						</span>
					</Select.Trigger>
					<!-- A solid background, as in the menus. -->
					<Select.Content class="bg-popover">
						<Select.Group>
							<Select.Item value="" label={m.album_category_none()} />
							{#each categories as category (category.slug)}
								<Select.Item
									value={category.slug}
									label={localized(category.name, category.nameEn)}
								/>
							{/each}
						</Select.Group>
					</Select.Content>
				</Select.Root>
			</Field.Field>
		</div>
		<Field.Field data-disabled={disabled}>
			<Field.Label for="{id}-about">{m.album_description()}</Field.Label>
			<Textarea
				id="{id}-about"
				bind:value={description.get, description.set}
				rows={3}
				maxlength={2000}
				{disabled}
			/>
		</Field.Field>
		{#if english}
			<Field.Field data-disabled={disabled}>
				<Field.Label for="{id}-about-en">{m.album_description_en()}</Field.Label>
				<Textarea
					id="{id}-about-en"
					bind:value={descriptionEn.get, descriptionEn.set}
					rows={3}
					maxlength={2000}
					{disabled}
				/>
			</Field.Field>
		{:else if isAdmin}
			<Button
				variant="outline"
				size="sm"
				class="self-start bg-transparent"
				onclick={() => (showEnglish = true)}
			>
				<LanguagesIcon data-icon="inline-start" />
				{m.album_add_english()}
			</Button>
		{/if}
		{#if isAdmin || album.tags.length}
			<Field.Field data-disabled={disabled}>
				<Field.Label for="{id}-tags">{m.album_tags()}</Field.Label>
				<TagsField
					id="{id}-tags"
					tags={draft.get('tags')}
					{disabled}
					onchange={(tags: string[]) => draft.set('tags', tags)}
				/>
			</Field.Field>
		{/if}
		<PicturesField {album} {disabled} {onchange} />
	</Field.Group>

	<div class="border-t pt-5"><StorageMeter album={album.id} photos={album.photos} /></div>
	{#if isAdmin}<DeleteAlbum {album} {ondeleted} />{/if}
</div>
