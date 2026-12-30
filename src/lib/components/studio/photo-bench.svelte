<script lang="ts">
	import LayersIcon from '@lucide/svelte/icons/layers';
	import ListChecksIcon from '@lucide/svelte/icons/list-checks';
	import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
	import Settings2Icon from '@lucide/svelte/icons/settings-2';
	import TrashIcon from '@lucide/svelte/icons/trash';
	import XIcon from '@lucide/svelte/icons/x';
	import { flushSync, onMount, tick, untrack, type Snippet } from 'svelte';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import shooting from '#lib/assets/shooting.svg';
	import shootingStill from '#lib/assets/shooting-still.svg';
	import ShortcutsDialog from '#lib/components/album/shortcuts-dialog.svelte';
	import MovingPicture from '#lib/components/moving-picture.svelte';
	import PhotoMenu from '#lib/components/photo-menu.svelte';
	import PhotoSortMenu from '#lib/components/photo-sort-menu.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as ContextMenu from '#lib/components/ui/context-menu/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { localized } from '#lib/localized.js';
	import { m } from '#lib/paraglide/messages.js';
	import { nearEnd, PhotoPicker } from '#lib/photo-picker.js';
	import { PhotoSelection } from '#lib/photo-selection.js';
	import { keepPhotoSort, type PhotoSort } from '#lib/photo-sort.js';
	import { mostAtOnce, uploads, type Finished } from '#lib/uploads.svelte.js';
	import type { AlbumDraft } from './album-draft.svelte';
	import ArrangeItems from './arrange-items.svelte';
	import BenchTile from './bench-tile.svelte';
	import { scrollWhileDragging, type Dragging } from './dragging.svelte';
	import { showNumber } from './format';
	import DeletePhotos from './delete-photos.svelte';
	import NewSection from './new-section.svelte';
	import SectionsDialog from './sections-dialog.svelte';
	import { savedPhotos, StudioPhotos, type StudioFilter } from './studio-photos.svelte';
	import type { StudioPhoto, StudioPhotoPage } from './types';
	import TileSkeletons from './tile-skeletons.svelte';
	import UploadButton from './upload-button.svelte';

	/** Make a new one for every album. */
	type Props = {
		draft: AlbumDraft;
		/** The photos that the address asks for. */
		photos: { filter: StudioFilter; sort: PhotoSort; first: StudioPhotoPage };
		/** Other photos that are on their way. */
		coming?: StudioFilter;
		dragging: Dragging;
		address: (place: StudioFilter) => string;
		/** Shows a short message. */
		say: (text: string, failed?: boolean) => void;
		/** Lies over the photos while files are dragged. */
		cover: Snippet;
	};
	let { draft, photos: asked, coming, dragging, address, say, cover }: Props = $props();
	const album = $derived(draft.album);

	const { filter, sort, first } = $derived(asked);
	const photos = $derived(
		new StudioPhotos(
			untrack(() => album.id),
			filter,
			first,
			sort,
			untrack(() => draft.photos)
		)
	);
	const section = $derived(filter.section);
	/** What people chose last. */
	const chosen = $derived(coming ?? filter);

	let selection = $state.raw<PhotoSelection>();
	let list = $state<HTMLElement>();
	let scroller: HTMLElement;
	let startButton = $state<HTMLElement | null>(null);
	let stopButton = $state<HTMLElement | null>(null);
	let sorting = $state(false);
	let naming = $state(false);
	let showingShortcuts = $state(false);
	let busy = $state(false);
	/** Of a right click. */
	let menuOpen = $state(false);
	let menuPicked = $state.raw(pick([]));
	const menuPlaces = $derived(menuPicked.places);
	/** Which photos go into a new section: the chosen ones, or one that is not chosen. */
	let subject = $state.raw(pick([]));

	/** Which photos people are asked about before they are deleted. */
	let leaving = $state.raw<Picked>();
	let deleted = false;

	/**
	 * The photos that people start to do something with. Another order or section can load before they
	 * are done, and then other photos are at these places.
	 */
	type Picked = {
		places: number[];
		/** The choice that all of them are from. A photo can also be dragged or right-clicked by itself. */
		selection?: PhotoSelection;
		/** Undefined when some of them could not be loaded. */
		load: () => Promise<StudioPhoto[] | undefined>;
		/** How many of them it loads, when some are left out. */
		count?: number;
	};
	function pick(places: number[]): Picked {
		const from = photos;
		const here = places.flatMap((place) => from.shown[place] ?? []);
		return {
			places,
			selection: places.every((place) => selection?.has(place)) ? selection : undefined,
			load: async () => (here.length === places.length ? here : from.at(places))
		};
	}

	/** Something is about photos at certain places. New photos would move them, so those wait. */
	const holding = $derived(
		Boolean(selection || leaving) || menuOpen || naming || busy || dragging.what === 'photos'
	);
	let held: Finished[] = [];
	let isOld = false;
	/** Puts photos in a section that is not saved yet, and waits for it too. */
	function putInUnsaved(finished: Finished[]) {
		for (const { slug: key } of album.sections.filter(({ slug }) => draft.sections.isNew(slug))) {
			const some = finished.filter(({ unsaved }) => unsaved === key);
			draft.photos.put(
				some.flatMap(({ photo }) => photo ?? []),
				key,
				true
			);
			// The album had these already.
			const ids = some.filter(({ photo }) => !photo).map(({ id }) => id);
			const find = (photos: StudioPhoto[]) => photos.filter(({ id }) => ids.includes(id));
			if (ids.length)
				savedPhotos(album.id, {}, (photos) => find(photos).length === ids.length)
					.then((photos) => draft.photos.put(find(photos), key, true))
					.catch(() => say(m.photos_change_failed(), true));
		}
	}
	function catchUp() {
		for (const { photo } of held) if (photo) photos.add(photo);
		putInUnsaved(held);
		held = [];
		if (isOld && !uploads.busy) {
			isOld = false;
			void invalidate('studio:photos');
		}
	}
	onMount(() =>
		uploads.listen((finished) => {
			if (finished.album !== album.id) return;
			if (finished.photo || finished.unsaved) held.push(finished);
			// A photo that the album had already may be new in this section.
			else if (finished.section) isOld = true;
			if (!holding) catchUp();
		})
	);
	$effect(() => {
		if (!holding) untrack(catchUp);
	});

	function start() {
		selection = new PhotoSelection();
		return selection;
	}
	async function stop() {
		// Its buttons and their menu go away.
		const hadFocus = document.activeElement?.closest('[data-choosing], [role=menu]');
		selection = undefined;
		await tick();
		if (hadFocus) startButton?.focus({ preventScroll: true });
	}
	async function choose() {
		start();
		await tick();
		stopButton?.focus({ preventScroll: true });
	}
	// Another section has other photos.
	let before = untrack(() => photos);
	$effect.pre(() => {
		if (photos === before) return;
		before = photos;
		untrack(() => (selection = undefined));
		menuOpen = false;
		held = held.filter(({ unsaved }) => unsaved);
		scroller.scrollTop = 0;
	});

	/** Shows what was just saved. */
	export async function reload() {
		const saved = section && draft.sections.isNew(section)?.saved.slug;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the page makes the address
		if (saved) return goto(address({ section: saved }), { replace: true, reset: false });
		selection = undefined;
		menuOpen = false;
		held = held.filter(({ unsaved }) => unsaved);
		await photos.reload();
	}
	// It was deleted, or it was new and people changed their mind.
	$effect(() => {
		if (!section || draft.saving || album.sections.some(({ slug }) => slug === section)) return;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the page makes the address
		void goto(address({}), { replace: true, reset: false });
	});

	const picker = new PhotoPicker({
		list: () => list!,
		photos: () => photos,
		selection: () => selection,
		start,
		stop: () => void stop(),
		help: () => (showingShortcuts = true),
		view: () => scroller.getBoundingClientRect()
	});
	function onkeydown(event: KeyboardEvent) {
		// Not while a phone or tablet shows the details in its place.
		if (!list?.offsetParent || draft.saving || coming) return;
		picker.onkeydown(event);
		const inPage = !(event.target as Element).closest?.(
			'input, textarea, [contenteditable], [role=dialog], [role=alertdialog], [role=menu]'
		);
		if ((event.key === 'Delete' || event.key === 'Backspace') && inPage && selection?.size) {
			event.preventDefault();
			void askToDelete(pick(selection.places));
		}
	}

	/** Does something with these photos, also with those that are not loaded yet. */
	async function change(picked: Picked, work: (photos: StudioPhoto[]) => void) {
		if (busy || !picked.places.length) return 0;
		busy = true;
		const found = await picked.load();
		busy = false;
		if (!found) {
			say(m.photos_change_failed(), true);
			return 0;
		}
		const before = photos.total;
		work(found);
		// One that was dragged or right-clicked by itself leaves the choice alone. But when some left
		// this list, the rest is at other places now.
		const wereChosen = picked.selection && picked.selection === selection;
		if (wereChosen || photos.total !== before) void stop();
		return found.length;
	}

	const allIn = (slug: string, places: number[]) =>
		places.length > 0 && places.every((place) => photos.shown[place]?.sections.includes(slug));
	function askForName(picked: Picked) {
		subject = picked;
		naming = true;
	}

	async function put(slug: string, picked: Picked, into: boolean) {
		const section = album.sections.find((section) => section.slug === slug);
		const done = await change(picked, (found) => draft.photos.put(found, slug, into));
		if (!done || !section) return;
		const { name, nameEn } = section;
		const text = { count: showNumber(done), section: localized(name, nameEn) };
		say(into ? m.photos_dropped(text) : m.photos_taken_out(text));
	}
	/** Helpers only delete what they added, so for them the others are left out before asking. */
	async function askToDelete(picked: Picked) {
		if (busy || !picked.places.length) return;
		deleted = false;
		if (!album.isHelper) return void (leaving = picked);
		busy = true;
		const found = await picked.load();
		busy = false;
		if (!found) return say(m.photos_change_failed(), true);
		const own = found.filter(({ canDelete }) => canDelete);
		if (!own.length) return say(m.photos_delete_own_only(), true);
		leaving = { ...picked, load: () => Promise.resolve(own), count: own.length };
	}
	/** Does not wait for saving, and leaves everything else that is not saved as it is. */
	async function remove() {
		if (busy || !leaving) return;
		busy = true;
		const found = await leaving.load();
		const done = found && (await draft.deletePhotos(found.map(({ id }) => id)));
		busy = false;
		deleted = true;
		leaving = undefined;
		// The rest is at other places now.
		if (found) void stop();
		if (done) {
			const { length } = found;
			say(m.photos_deleted({ count: length, text: showNumber(length) }));
		} else say(m.photos_delete_failed(), true);
	}
	const useAsCover = (picked: Picked) =>
		void change(picked, ([photo]) => photo && draft.useAsCover(photo));

	let dragged = $state.raw(pick([]));
	let dragPicture = $state<HTMLElement>();
	function drag(event: DragEvent, place: number) {
		// All chosen photos go along with one of them.
		flushSync(() => (dragged = pick(selection?.has(place) ? selection.places : [place])));
		dragging.startPhotos(event, dragPicture!);
	}
	/** The photos that are being dragged were dropped on this section. */
	export const dropOn = (slug: string) => void put(slug, dragged, true);

	const connected = $derived(album.storage === 'active');
	const target = $derived(draft.target(section));
</script>

<svelte:window {onkeydown} />

{#snippet choice(place: StudioFilter, name: string, count: number, current: boolean)}
	{const drop = $derived(dragging.what && place.section)}
	<Button
		href={address(place)}
		draggable="false"
		variant="outline"
		data-drop={place.section && `section:${place.section}`}
		class={[
			'bg-transparent aria-[current]:bg-foreground aria-[current]:text-background',
			// While something is dragged, the sections stand out as places for it.
			dragging.what && !place.section && 'opacity-40',
			drop && 'border-dashed border-foreground',
			place.section &&
				dragging.isOver('section', place.section) &&
				'bg-primary! text-primary-foreground!'
		]}
		aria-current={current ? 'true' : undefined}
	>
		{name}
		<span class="font-normal tabular-nums opacity-70">{showNumber(count)}</span>
	</Button>
{/snippet}

{#snippet arrange(places: number[], picked: () => Picked)}
	<ArrangeItems
		sections={album.sections}
		allIn={(slug: string) => allIn(slug, places)}
		onput={(slug: string, into: boolean) => void put(slug, picked(), into)}
		onnew={() => askForName(picked())}
		oncover={album.canEdit ? () => useAsCover(picked()) : undefined}
		single={places.length === 1}
	/>
{/snippet}

<div class="flex min-h-0 flex-1 flex-col" inert={draft.saving}>
	{#if album.photos || album.sections.length}
		<div class="@container flex items-center gap-3 px-4 pb-3">
			{#if selection && !dragging.what}
				<div class="flex min-w-0 flex-1" data-choosing>
					<Button
						bind:ref={stopButton}
						class="bg-foreground text-background tabular-nums hover:bg-foreground/85"
						title={m.photos_select_stop()}
						onclick={() => void stop()}
					>
						<XIcon data-icon="inline-start" />
						{m.photos_selecting({ count: showNumber(selection.size) })}
					</Button>
				</div>
				<div class="grid auto-cols-fr grid-flow-col gap-3" data-choosing>
					<DropdownMenu.Root>
						<DropdownMenu.Trigger disabled={!selection.size || busy}>
							{#snippet child({ props })}
								<Button {...props} variant="outline" class="bg-transparent">
									<LayersIcon data-icon="inline-start" />
									{m.photos_arrange()}
								</Button>
							{/snippet}
						</DropdownMenu.Trigger>
						<DropdownMenu.Content align="end" class="min-w-52 bg-popover">
							{@render arrange(selection.places, () => pick(selection!.places))}
						</DropdownMenu.Content>
					</DropdownMenu.Root>
					<Button
						variant="destructive"
						disabled={!selection.size || busy}
						onclick={() => void askToDelete(pick(selection!.places))}
					>
						<TrashIcon data-icon="inline-start" />
						{m.photos_delete()}
					</Button>
				</div>
			{:else}
				<nav
					aria-label={m.album_sections()}
					data-sveltekit-preload-data="tap"
					class="-my-1 -ml-4 flex min-w-0 flex-1 [scrollbar-width:none] gap-2 overflow-x-auto py-1 pl-4"
					{@attach scrollWhileDragging}
				>
					{@render choice({}, m.albums_all(), album.photos, !chosen.section && !chosen.unsorted)}
					{#each album.sections as { slug, name, nameEn, photos } (slug)}
						{@render choice(
							{ section: slug },
							localized(name, nameEn),
							photos,
							slug === chosen.section
						)}
					{/each}
					{#if album.sections.length && (album.unsorted || filter.unsorted)}
						{@render choice(
							{ unsorted: true },
							m.sections_unsorted(),
							album.unsorted,
							Boolean(chosen.unsorted)
						)}
					{/if}
					<Button variant="ghost" onclick={() => (sorting = true)}>
						<Settings2Icon data-icon="inline-start" />
						{m.sections_manage()}
					</Button>
				</nav>
				<PhotoSortMenu
					{sort}
					onselect={(sort: PhotoSort) => {
						keepPhotoSort(sort);
						void invalidate('studio:photos');
					}}
					disabled={!photos.total}
					labelClass="@max-2xl:sr-only"
				/>
				<Button
					bind:ref={startButton}
					variant="outline"
					class="bg-transparent"
					disabled={!photos.total}
					onclick={() => void choose()}
				>
					<ListChecksIcon data-icon="inline-start" />
					{m.photos_select()}
				</Button>
			{/if}
		</div>
	{/if}
	<div class="relative flex min-h-0 flex-1 flex-col">
		<div
			bind:this={scroller}
			class="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-1"
			style:padding-bottom="max(8rem, {uploads.covers + 32}px)"
		>
			{#if !connected}
				<p
					role="alert"
					class="mb-3 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive"
				>
					{album.ownStorage ? m.storage_disconnected_own() : m.storage_disconnected()}
					{#if album.ownStorage}
						<a
							href={resolve('/account/[[section]]', { section: 'storage' })}
							class="font-medium underline underline-offset-4"
						>
							{m.storage_open()}
						</a>
					{/if}
				</p>
			{/if}
			{#if photos.total}
				<PhotoMenu
					{picker}
					bind:open={menuOpen}
					bind:places={() => menuPicked.places, (places) => (menuPicked = pick(places))}
				>
					{#snippet items()}
						<ContextMenu.Label>
							{m.album_photos({ count: menuPlaces.length, text: showNumber(menuPlaces.length) })}
						</ContextMenu.Label>
						<ContextMenu.Separator />
						{@render arrange(menuPlaces, () => menuPicked)}
						<ContextMenu.Separator />
						<ContextMenu.Item variant="destructive" onSelect={() => void askToDelete(menuPicked)}>
							<TrashIcon />
							{m.photos_delete()}
							<ContextMenu.Shortcut>Delete</ContextMenu.Shortcut>
						</ContextMenu.Item>
						{#if selection}
							<ContextMenu.Item onSelect={() => void stop()}>
								<XIcon />
								{m.photos_select_stop()}
								<ContextMenu.Shortcut>Esc</ContextMenu.Shortcut>
							</ContextMenu.Item>
						{/if}
					{/snippet}
					{#snippet children(trigger)}
						<ul
							{...trigger}
							{@attach (element: HTMLElement) => {
								list = element;
								return () => (list = undefined);
							}}
							class="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2 select-none"
						>
							{#each photos.shown as photo, index (photo.id)}
								<BenchTile
									{photo}
									{index}
									selecting={Boolean(selection)}
									selected={selection?.has(index) ?? false}
									aimed={menuOpen &&
										menuPlaces.length === 1 &&
										menuPlaces[0] === index &&
										!selection?.has(index)}
									onpress={(event: MouseEvent) => picker.press(index, event)}
									ontoggle={() => picker.toggle(index)}
									ondragstart={(event: DragEvent) => drag(event, index)}
								/>
							{/each}
						</ul>
					{/snippet}
				</PhotoMenu>
				{#if photos.shown.length < photos.total}
					<div class="flex h-24 items-center justify-center">
						{#if photos.failed}
							<Button variant="outline" onclick={() => void photos.more()}>
								<RotateCwIcon data-icon="inline-start" />
								{m.error_retry()}
							</Button>
						{:else}
							{#key photos.shown}<div
									{@attach nearEnd(() => photos.more(), { inside: true })}
								></div>{/key}
						{/if}
					</div>
				{/if}
			{:else if album.photos}
				<Empty.Root class="flex-none">
					<Empty.Header>
						<Empty.Media variant="icon"><LayersIcon /></Empty.Media>
						<Empty.Title>
							{filter.unsorted ? m.sections_sorted() : m.sections_empty()}
						</Empty.Title>
						{#if section}<Empty.Description>{m.sections_empty_hint()}</Empty.Description>{/if}
					</Empty.Header>
				</Empty.Root>
			{:else}
				<Empty.Root class="flex-none rounded-2xl border border-dashed">
					<Empty.Header>
						<Empty.Media>
							<MovingPicture
								picture={{ moving: shooting, still: shootingStill }}
								class="h-40 w-auto"
							/>
						</Empty.Media>
						<Empty.Title>
							<!-- Nobody drags files on a phone. -->
							<span class="[@media(hover:none)]:hidden">{m.drop_empty()}</span>
							<span class="hidden [@media(hover:none)]:inline">{m.drop_empty_touch()}</span>
						</Empty.Title>
						<Empty.Description>{m.drop_types({ most: mostAtOnce })}</Empty.Description>
					</Empty.Header>
					<Empty.Content><UploadButton to={target} disabled={!connected} /></Empty.Content>
				</Empty.Root>
			{/if}
		</div>
		{#if coming}
			<div class="absolute inset-0 z-10 overflow-hidden bg-background"><TileSkeletons /></div>
		{/if}
		{@render cover()}
	</div>
</div>

<!-- Follows the mouse while photos are dragged. Out of sight, but drawn, or there is nothing to follow. -->
<div
	bind:this={dragPicture}
	aria-hidden="true"
	class="pointer-events-none fixed top-0 -left-96 w-fit rounded-full bg-foreground px-3 py-1.5 text-sm font-medium text-background tabular-nums"
>
	{m.photos_dragging({ count: showNumber(dragged.places.length) })}
</div>

<SectionsDialog {draft} bind:open={sorting} />
<NewSection
	bind:open={naming}
	count={subject.places.length}
	oncreate={(name: string) => void put(draft.sections.add(name), subject, true)}
/>
<DeletePhotos
	count={leaving ? (leaving.count ?? leaving.places.length) : 0}
	others={leaving?.count === undefined ? 0 : leaving.places.length - leaving.count}
	{busy}
	onconfirm={() => void remove()}
	oncancel={() => (leaving = undefined)}
	onclosed={() => {
		// What opened it may be gone, together with the photos.
		if (deleted) startButton?.focus({ preventScroll: true });
		return deleted;
	}}
/>
{#if showingShortcuts}<ShortcutsDialog bind:open={showingShortcuts} studio />{/if}
