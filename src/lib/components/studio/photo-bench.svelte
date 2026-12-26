<script lang="ts">
	import LayersIcon from '@lucide/svelte/icons/layers';
	import ListChecksIcon from '@lucide/svelte/icons/list-checks';
	import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
	import Settings2Icon from '@lucide/svelte/icons/settings-2';
	import TrashIcon from '@lucide/svelte/icons/trash';
	import XIcon from '@lucide/svelte/icons/x';
	import { flushSync, onMount, tick, untrack, type Snippet } from 'svelte';
	import { invalidate } from '$app/navigation';
	import { createApi } from '#lib/api.js';
	import shooting from '#lib/assets/shooting.svg';
	import shootingStill from '#lib/assets/shooting-still.svg';
	import ShortcutsDialog from '#lib/components/album/shortcuts-dialog.svelte';
	import MovingPicture from '#lib/components/moving-picture.svelte';
	import PhotoMenu from '#lib/components/photo-menu.svelte';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as ContextMenu from '#lib/components/ui/context-menu/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { localized } from '#lib/localized.js';
	import { m } from '#lib/paraglide/messages.js';
	import { nearEnd, PhotoPicker } from '#lib/photo-picker.js';
	import { PhotoSelection } from '#lib/photo-selection.js';
	import { mostAtOnce, uploads, type SentPhoto } from '#lib/uploads.svelte.js';
	import ArrangeItems from './arrange-items.svelte';
	import BenchTile from './bench-tile.svelte';
	import { scrollWhileDragging, type Dragging } from './dragging.svelte';
	import { showNumber } from './format';
	import NewSection from './new-section.svelte';
	import SectionsDialog from './sections-dialog.svelte';
	import { StudioPhotos, type StudioFilter } from './studio-photos.svelte';
	import type { StudioAlbum, StudioPhotoPage } from './types';
	import UploadButton from './upload-button.svelte';

	/** Make a new one for every album. */
	type Props = {
		album: StudioAlbum;
		/** The photos that the address asks for. */
		photos: { filter: StudioFilter; first: StudioPhotoPage };
		isAdmin: boolean;
		dragging: Dragging;
		address: (place: StudioFilter) => string;
		/** Loads the album again. */
		onchange: () => Promise<unknown>;
		/** Shows a short message. */
		say: (text: string, failed?: boolean) => void;
		/** Lies over the photos while files are dragged. */
		cover: Snippet;
	};
	let { album, photos: asked, isAdmin, dragging, address, onchange, say, cover }: Props = $props();

	const { filter, first } = $derived(asked);
	const photos = $derived(
		new StudioPhotos(
			untrack(() => album.id),
			filter,
			first
		)
	);
	const section = $derived(filter.section);

	let selection = $state.raw<PhotoSelection>();
	let list = $state<HTMLElement>();
	let scroller: HTMLElement;
	let startButton = $state<HTMLElement | null>(null);
	let stopButton = $state<HTMLElement | null>(null);
	let sorting = $state(false);
	let naming = $state(false);
	let deleting = $state(false);
	let showingShortcuts = $state(false);
	let busy = $state(false);
	/** Of a right click. */
	let menuOpen = $state(false);
	let menuPlaces = $state.raw<number[]>([]);
	/** What the open dialog is about: the chosen photos, or one that is not chosen. */
	let subject = $state.raw<number[]>([]);

	/** Something is about photos at certain places. New photos would move them, so those wait. */
	const holding = $derived(
		Boolean(selection) || menuOpen || naming || deleting || dragging.what === 'photos'
	);
	let held: SentPhoto[] = [];
	let isOld = false;
	function catchUp() {
		for (const photo of held) photos.add(photo);
		held = [];
		if (isOld && !uploads.busy) {
			isOld = false;
			void invalidate('studio:photos');
		}
	}
	onMount(() =>
		uploads.listen((finished) => {
			if (finished.album !== album.id) return;
			if (finished.photo) held.push(finished.photo);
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
		held = [];
		scroller.scrollTop = 0;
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
		if (!list?.offsetParent) return;
		picker.onkeydown(event);
		const inPage = !(event.target as Element).closest?.(
			'input, textarea, [contenteditable], [role=dialog], [role=alertdialog], [role=menu]'
		);
		if ((event.key === 'Delete' || event.key === 'Backspace') && inPage && selection?.size) {
			event.preventDefault();
			askToDelete(selection.places);
		}
	}

	const route = () => createApi(location.origin).v1.albums({ album: album.id });
	/** The API takes this many at a time. */
	const most = 500;
	async function inParts(ids: string[], send: (part: string[]) => Promise<{ error: unknown }>) {
		for (let from = 0; from < ids.length; from += most) {
			const part = ids.slice(from, from + most);
			const { error } = await send(part).catch((error: unknown) => ({ error }));
			if (error) return ids.slice(0, from);
		}
		return ids;
	}
	/** Does something with the chosen photos, also with those that are not loaded yet. */
	async function change(places: number[], work: (ids: string[]) => Promise<string[]>) {
		if (busy || !places.length) return [];
		busy = true;
		const chosen = await photos.at(places);
		const done = chosen ? await work(chosen.map(({ id }) => id)) : [];
		busy = false;
		if (done.length < places.length) say(m.photos_change_failed(), true);
		if (done.length) void onchange();
		return done;
	}

	const allIn = (slug: string, places: number[]) =>
		places.length > 0 && places.every((place) => photos.shown[place]?.sections.includes(slug));
	const areChosen = (places: number[]) => places.every((place) => selection?.has(place));
	function askForName(places: number[]) {
		subject = places;
		naming = true;
	}
	function askToDelete(places: number[]) {
		subject = places;
		deleting = true;
	}

	async function put(slug: string, places: number[], into: boolean) {
		const { name, nameEn } = album.sections.find((section) => section.slug === slug) ?? {
			name: slug,
			nameEn: null
		};
		// One that was dragged or right-clicked by itself leaves the choice alone.
		const wereChosen = areChosen(places);
		const done = await change(places, (ids) =>
			inParts(ids, (part) =>
				route()
					.sections({ section: slug })
					.photos.patch(into ? { add: part } : { remove: part })
			)
		);
		if (!done.length) return;
		// The rest would be at other places now.
		const moved = photos.move(done, slug, into);
		// After a failure the choice stays, for another try.
		if (moved || (wereChosen && done.length === places.length)) void stop();
		const text = { count: showNumber(done.length), section: localized(name, nameEn) };
		say(into ? m.photos_dropped(text) : m.photos_taken_out(text));
	}
	/** Makes a section for them. */
	async function putInNew(name: string) {
		const places = subject;
		const { data } = await route()
			.sections.post({ name })
			.catch(() => ({ data: null }));
		if (!data) return false;
		await onchange();
		void put(data.slug, places, true);
		return true;
	}
	async function remove() {
		deleting = false;
		const done = await change(subject, (ids) =>
			inParts(ids, (part) => route().photos.delete({ photos: part }))
		);
		if (!done.length) return;
		photos.remove(done);
		void stop();
	}
	async function useAsCover(place: number) {
		const wasChosen = areChosen([place]);
		const photo = photos.shown[place];
		const { error } = await route()
			.patch({ cover: photo.id })
			.catch((error: unknown) => ({ error }));
		if (error) return say(m.photos_change_failed(), true);
		if (wasChosen) void stop();
		await onchange();
	}

	/** The places of the photos that are being dragged. */
	let dragged = $state.raw<number[]>([]);
	let dragPicture = $state<HTMLElement>();
	function drag(event: DragEvent, place: number) {
		// All chosen photos go along with one of them.
		flushSync(() => (dragged = selection?.has(place) ? selection.places : [place]));
		dragging.startPhotos(event, dragPicture!);
	}
	/** The photos that are being dragged were dropped on this section. */
	export const dropOn = (slug: string) => void put(slug, dragged, true);

	const connected = $derived(album.storage === 'active');
	const target = $derived({ album: { id: album.id, name: album.name }, section });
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

{#snippet arrange(places: number[])}
	<ArrangeItems
		sections={album.sections}
		allIn={(slug: string) => allIn(slug, places)}
		onput={(slug: string, into: boolean) => void put(slug, places, into)}
		onnew={() => askForName(places)}
		oncover={isAdmin ? () => void useAsCover(places[0]) : undefined}
		single={places.length === 1}
	/>
{/snippet}

<div class="flex min-h-0 flex-1 flex-col">
	{#if album.photos || album.sections.length}
		<div class="flex items-center gap-3 px-4 pb-3">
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
							{@render arrange(selection.places)}
						</DropdownMenu.Content>
					</DropdownMenu.Root>
					<Button
						variant="destructive"
						disabled={!selection.size || busy}
						onclick={() => askToDelete(selection!.places)}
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
					{@render choice({}, m.albums_all(), album.photos, !section && !filter.unsorted)}
					{#each album.sections as { slug, name, nameEn, photos } (slug)}
						{@render choice({ section: slug }, localized(name, nameEn), photos, slug === section)}
					{/each}
					{#if album.sections.length && (album.unsorted || filter.unsorted)}
						{@render choice(
							{ unsorted: true },
							m.sections_unsorted(),
							album.unsorted,
							Boolean(filter.unsorted)
						)}
					{/if}
					<Button variant="ghost" onclick={() => (sorting = true)}>
						<Settings2Icon data-icon="inline-start" />
						{m.sections_manage()}
					</Button>
				</nav>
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
		<div bind:this={scroller} class="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-1 pb-32">
			{#if !connected}
				<p
					role="alert"
					class="mb-3 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive"
				>
					{m.storage_disconnected()}
				</p>
			{/if}
			{#if photos.total}
				<PhotoMenu {picker} bind:open={menuOpen} bind:places={menuPlaces}>
					{#snippet items()}
						<ContextMenu.Label>
							{m.album_photos({ count: menuPlaces.length, text: showNumber(menuPlaces.length) })}
						</ContextMenu.Label>
						<ContextMenu.Separator />
						{@render arrange(menuPlaces)}
						<ContextMenu.Separator />
						<ContextMenu.Item variant="destructive" onSelect={() => askToDelete(menuPlaces)}>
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
		{@render cover()}
	</div>
</div>

<!-- Follows the mouse while photos are dragged. Out of sight, but drawn, or there is nothing to follow. -->
<div
	bind:this={dragPicture}
	aria-hidden="true"
	class="pointer-events-none fixed top-0 -left-96 w-fit rounded-full bg-foreground px-3 py-1.5 text-sm font-medium text-background tabular-nums"
>
	{m.photos_dragging({ count: showNumber(dragged.length) })}
</div>

<SectionsDialog
	{album}
	bind:open={sorting}
	{onchange}
	ondeleted={() => void invalidate('studio:photos')}
/>
<NewSection bind:open={naming} count={subject.length} oncreate={putInNew} />
{#if showingShortcuts}<ShortcutsDialog bind:open={showingShortcuts} studio />{/if}
<AlertDialog.Root bind:open={deleting}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>
				{m.photos_delete_title({ count: showNumber(subject.length) })}
			</AlertDialog.Title>
			<AlertDialog.Description>{m.photos_delete_what()}</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>
				<XIcon data-icon="inline-start" />
				{m.cancel()}
			</AlertDialog.Cancel>
			<AlertDialog.Action variant="destructive" onclick={() => void remove()}>
				<TrashIcon data-icon="inline-start" />
				{m.photos_delete_go()}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
