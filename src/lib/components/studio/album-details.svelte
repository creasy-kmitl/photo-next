<script lang="ts">
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
	import EyeIcon from '@lucide/svelte/icons/eye';
	import LanguagesIcon from '@lucide/svelte/icons/languages';
	import ShapesIcon from '@lucide/svelte/icons/shapes';
	import TagIcon from '@lucide/svelte/icons/tag';
	import TextIcon from '@lucide/svelte/icons/text-align-start';
	import TypeIcon from '@lucide/svelte/icons/type';
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { localized } from '#lib/localized.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { AlbumDraft } from './album-draft.svelte';
	import DateField from './date-field.svelte';
	import DeleteAlbum from './delete-album.svelte';
	import FacesField from './faces-field.svelte';
	import LeaveAlbum from './leave-album.svelte';
	import PicturesField from './pictures-field.svelte';
	import SlugField from './slug-field.svelte';
	import StorageMeter from './storage-meter.svelte';
	import TagsField from './tags-field.svelte';
	import type { Category, StudioAlbum, Visibility } from './types';
	import VisibilityMenu from './visibility-menu.svelte';

	/** Make a new one for every album. */
	type Props = {
		/** As it is saved. */
		album: StudioAlbum;
		/** ID of the person who looks at it. */
		me: string;
		draft: AlbumDraft;
		categories: Category[];
		/** The album was deleted, or this person does not help with it any more. */
		ongone: () => void;
	};
	let { album, me, draft, categories, ongone }: Props = $props();
	const id = $props.id();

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
	const disabled = $derived(!album.canEdit);
	const chosen = $derived(categories.find(({ slug }) => slug === draft.get('category')));

	let slugField = $state<{ focus: () => void }>();
	/** To the field that has to be corrected. */
	export const correct = (field: 'name' | 'slug') =>
		field === 'name' ? nameInput?.focus() : slugField?.focus();
	let nameInput = $state<HTMLInputElement | null>(null);
	/** For an album that was just made. */
	export const typeName = () => {
		nameInput?.focus();
		nameInput?.select();
	};
</script>

<div class="flex flex-col gap-6 p-4 pb-32">
	<div class="grid auto-cols-fr grid-flow-col gap-3">
		<VisibilityMenu
			value={draft.get('visibility')}
			disabled={!album.canManage}
			onchoose={(value: Visibility) => draft.set('visibility', value)}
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

	<!-- The icons before the names of the fields. -->
	<Field.Group
		class="gap-5 [&_[data-slot=field-label]>svg]:size-4 [&_[data-slot=field-label]>svg]:shrink-0 [&_[data-slot=field-label]>svg]:text-muted-foreground [&_[data-slot=field-title]>svg]:size-4 [&_[data-slot=field-title]>svg]:shrink-0 [&_[data-slot=field-title]>svg]:text-muted-foreground"
	>
		<Field.Field data-invalid={draft.nameMissing} data-disabled={disabled}>
			<Field.Label for="{id}-name"><TypeIcon />{m.album_name()}</Field.Label>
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
				<Field.Label for="{id}-name-en"><LanguagesIcon />{m.album_name_en()}</Field.Label>
				<Input
					id="{id}-name-en"
					bind:value={nameEn.get, nameEn.set}
					maxlength={120}
					autocomplete="off"
					{disabled}
				/>
			</Field.Field>
		{/if}
		<SlugField bind:this={slugField} draft={draft.slug} {disabled} />
		<div class="grid gap-5 sm:grid-cols-2">
			<Field.Field data-disabled={disabled}>
				<Field.Label for="{id}-date"><CalendarDaysIcon />{m.album_date()}</Field.Label>
				<DateField
					id="{id}-date"
					value={draft.get('date')}
					{disabled}
					onchange={(value: string) => draft.set('date', value)}
				/>
			</Field.Field>
			<Field.Field data-disabled={disabled}>
				<Field.Label for="{id}-category"><ShapesIcon />{m.albums_category()}</Field.Label>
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
			<Field.Label for="{id}-about"><TextIcon />{m.album_description()}</Field.Label>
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
				<Field.Label for="{id}-about-en"><LanguagesIcon />{m.album_description_en()}</Field.Label>
				<Textarea
					id="{id}-about-en"
					bind:value={descriptionEn.get, descriptionEn.set}
					rows={3}
					maxlength={2000}
					{disabled}
				/>
			</Field.Field>
		{:else if album.canEdit}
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
		{#if album.canEdit || album.tags.length}
			<Field.Field data-disabled={disabled}>
				<Field.Label for="{id}-tags"><TagIcon />{m.album_tags()}</Field.Label>
				<TagsField
					id="{id}-tags"
					tags={draft.get('tags')}
					{disabled}
					onchange={(tags: string[]) => draft.set('tags', tags)}
				/>
			</Field.Field>
		{/if}
		<PicturesField {draft} {disabled} />
		{#if album.faceSearch !== null}<FacesField
				{album}
				{draft}
				disabled={!(album.canOpenFaces || (album.canManage && album.faceSearch))}
			/>{/if}
	</Field.Group>

	<div class="border-t pt-5"><StorageMeter album={album.id} photos={album.photos} /></div>
	{#if album.canManage}<DeleteAlbum {album} ondeleted={ongone} />
	{:else if album.isHelper}<LeaveAlbum {album} {me} onleft={ongone} />{/if}
</div>
