<script lang="ts">
	import ArrowDownIcon from '@lucide/svelte/icons/arrow-down';
	import ArrowUpIcon from '@lucide/svelte/icons/arrow-up';
	import LanguagesIcon from '@lucide/svelte/icons/languages';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import TrashIcon from '@lucide/svelte/icons/trash';
	import XIcon from '@lucide/svelte/icons/x';
	import sorting from '#lib/assets/sorting.svg';
	import sortingStill from '#lib/assets/sorting-still.svg';
	import unsorting from '#lib/assets/unsorting.svg';
	import unsortingStill from '#lib/assets/unsorting-still.svg';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { AlbumDraft } from './album-draft.svelte';
	import { showNumber } from './format';
	import type { StudioAlbum } from './types';

	type Section = StudioAlbum['sections'][number];
	type Props = { draft: AlbumDraft; open: boolean };
	let { draft, open = $bindable() }: Props = $props();
	const album = $derived(draft.album);

	let name = $state('');
	let busy = $state(false);
	let failed = $state(false);
	let leaving = $state.raw<Section>();
	let showEnglish = $state(false);
	const english = $derived(showEnglish || album.sections.some(({ nameEn }) => nameEn));

	function add(event: SubmitEvent) {
		event.preventDefault();
		if (!name.trim()) return;
		draft.sections.add(name.trim());
		name = '';
	}
	function rename(section: Section, key: 'name' | 'nameEn', input: HTMLInputElement) {
		const value = input.value.trim();
		// A section always has a name.
		if (!value && key === 'name') input.value = section.name;
		else draft.sections.rename(section.slug, { [key]: value || null });
	}
	async function remove(section: Section) {
		leaving = undefined;
		busy = true;
		failed = false;
		await draft.removeSection(section.slug).catch(() => (failed = true));
		busy = false;
	}
</script>

{#snippet nameInput(section: Section, key: 'name' | 'nameEn', label: string)}
	<Input
		value={section[key] ?? ''}
		maxlength={120}
		aria-label="{label} {section.name}"
		placeholder={label}
		onblur={(event: FocusEvent & { currentTarget: HTMLInputElement }) =>
			rename(section, key, event.currentTarget)}
		onkeydown={(event: KeyboardEvent & { currentTarget: HTMLInputElement }) => {
			if (event.key === 'Enter' && !event.isComposing) event.currentTarget.blur();
		}}
	/>
{/snippet}

<Dialog.Root bind:open onOpenChange={() => (failed = false)}>
	<Dialog.Content class="max-h-dvh overflow-x-hidden overflow-y-auto">
		<DialogPicture picture={{ moving: sorting, still: sortingStill }} low />
		<Dialog.Header>
			<Dialog.Title>{m.album_sections()}</Dialog.Title>
			<Dialog.Description>{m.sections_hint()}</Dialog.Description>
		</Dialog.Header>
		{#if album.sections.length}
			<ul class="-m-1 flex max-h-[50dvh] flex-col gap-2 overflow-y-auto p-1">
				{#each album.sections as section, index (section.slug)}
					<li class="flex items-start gap-1">
						<div class="flex min-w-0 flex-1 flex-col gap-1">
							{@render nameInput(section, 'name', m.sections_name())}
							{#if english}{@render nameInput(section, 'nameEn', m.album_name_en())}{/if}
						</div>
						<Button
							variant="ghost"
							size="icon"
							aria-label={m.sections_up({ name: section.name })}
							disabled={!index}
							onclick={() => draft.sections.move(index, -1)}
						>
							<ArrowUpIcon />
						</Button>
						<Button
							variant="ghost"
							size="icon"
							aria-label={m.sections_down({ name: section.name })}
							disabled={index === album.sections.length - 1}
							onclick={() => draft.sections.move(index, 1)}
						>
							<ArrowDownIcon />
						</Button>
						<Button
							variant="ghost"
							size="icon"
							aria-label={m.sections_delete({ name: section.name })}
							disabled={busy}
							onclick={() => (section.photos ? (leaving = section) : void remove(section))}
						>
							<TrashIcon />
						</Button>
					</li>
				{/each}
			</ul>
		{/if}
		<form onsubmit={add}>
			<Field.Field data-invalid={failed}>
				<div class="flex gap-2">
					<Input
						bind:value={name}
						maxlength={120}
						placeholder={m.sections_new_example()}
						aria-label={m.sections_new()}
					/>
					<Button type="submit" variant="outline" disabled={!name.trim()}>
						<PlusIcon data-icon="inline-start" />
						{m.sections_add()}
					</Button>
				</div>
				{#if failed}<Field.Error>{m.photos_change_failed()}</Field.Error>{/if}
			</Field.Field>
		</form>
		{#if album.sections.length && !english}
			<Button variant="ghost" size="sm" class="self-start" onclick={() => (showEnglish = true)}>
				<LanguagesIcon data-icon="inline-start" />
				{m.album_name_en()}
			</Button>
		{/if}
	</Dialog.Content>
</Dialog.Root>

<AlertDialog.Root bind:open={() => Boolean(leaving), (open) => !open && (leaving = undefined)}>
	<AlertDialog.Content class="max-h-dvh overflow-x-hidden overflow-y-auto">
		<DialogPicture picture={{ moving: unsorting, still: unsortingStill }} />
		<AlertDialog.Header>
			<AlertDialog.Title>
				{m.sections_delete_title({ name: leaving?.name ?? '' })}
			</AlertDialog.Title>
			<AlertDialog.Description>
				{m.sections_delete_what({ count: showNumber(leaving?.photos ?? 0) })}
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer class="sm:grid sm:grid-cols-2 sm:gap-3">
			<AlertDialog.Cancel>
				<XIcon data-icon="inline-start" />
				{m.cancel()}
			</AlertDialog.Cancel>
			<AlertDialog.Action variant="destructive" onclick={() => leaving && remove(leaving)}>
				<TrashIcon data-icon="inline-start" />
				{m.photos_delete()}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
