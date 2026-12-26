<script lang="ts">
	import { onMount } from 'svelte';
	import CheckIcon from '@lucide/svelte/icons/check';
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import DownloadIcon from '@lucide/svelte/icons/download';
	import InfoIcon from '@lucide/svelte/icons/info';
	import ShareIcon from '@lucide/svelte/icons/share-2';
	import XIcon from '@lucide/svelte/icons/x';
	import type { AlbumPhoto, AlbumPhotos } from '#lib/album-photos.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { downloadAddress } from '#lib/download-photos.js';
	import type { Favorites } from '#lib/favorites.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import FilmStrip from './film-strip.svelte';
	import FavoriteButton from './favorite-button.svelte';
	import PhotoDetails from './photo-details.svelte';

	type Props = {
		photos: AlbumPhotos;
		/** The photo to start with. */
		start: number;
		/** The name of the album, for the app that a photo is shared to. */
		album: string;
		/** The address of a photo, for the link to share. */
		href: (photo: AlbumPhoto) => string;
		favorites: Favorites;
		onfavorite: (photo: AlbumPhoto) => void;
		/** Another photo has been on screen for a moment. */
		onshow: (index: number) => void;
		onclose: (index: number) => void;
	};
	let { photos, start, album, href, favorites, onfavorite, onshow, onclose }: Props = $props();

	// svelte-ignore state_referenced_locally
	let index = $state(start);
	let showDetails = $state(false);
	let copied = $state(false);
	let settled: ReturnType<typeof setTimeout> | undefined;
	let copiedTimer: ReturnType<typeof setTimeout> | undefined;

	const photo = $derived(photos.at(index));
	const near = $derived([index - 1, index, index + 1].filter((i) => i >= 0 && i < photos.total));

	function show(next: number) {
		if (next < 0 || next >= photos.total) return;
		index = next;
		copied = false;
		clearTimeout(settled);
		// Not at once: browsers refuse to change the address many times in a row.
		settled = setTimeout(() => onshow(index), 250);
		void Promise.all([photos.need(next - 1), photos.need(next), photos.need(next + 1)]);
	}
	onMount(() => void Promise.all([photos.need(start - 1), photos.need(start + 1)]));

	function close() {
		clearTimeout(settled);
		onclose(index);
	}

	let content = $state<HTMLElement | null>(null);
	/** Not the first button, which Safari would then show with a ring. */
	function focusView(event: Event) {
		event.preventDefault();
		content?.focus({ preventScroll: true });
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		if (event.key === 'ArrowLeft') show(index - 1);
		else if (event.key === 'ArrowRight') show(index + 1);
		else return;
		event.preventDefault();
	}

	/** Phones and tablets show their own list of apps to share to. Elsewhere the link is copied. */
	async function share() {
		if (!photo) return;
		const url = new URL(href(photo), location.origin).href;
		if ('share' in navigator && matchMedia('(pointer: coarse)').matches) {
			try {
				return await navigator.share({ title: album, url });
			} catch (error) {
				// Closed without sharing, or pressed again while the list is still open.
				const { name } = error as DOMException;
				if (name === 'AbortError' || name === 'InvalidStateError') return;
			}
		}
		await navigator.clipboard.writeText(url);
		copied = true;
		clearTimeout(copiedTimer);
		copiedTimer = setTimeout(() => (copied = false), 2000);
	}

	// A finger moves the photo sideways to the next one, or down to close.
	let drag = $state.raw<{ id: number; x: number; y: number; dx: number; dy: number }>();
	let zoomed = $state(false);
	const sideways = $derived(drag && Math.abs(drag.dx) >= Math.abs(drag.dy) ? drag.dx : 0);
	const down = $derived(drag && !sideways ? Math.max(0, drag.dy) : 0);

	const watchZoom = () => {
		const view = window.visualViewport;
		const look = () => (zoomed = (view?.scale ?? 1) > 1.01);
		view?.addEventListener('resize', look);
		return () => view?.removeEventListener('resize', look);
	};
	function onpointerdown(event: PointerEvent) {
		if (event.pointerType === 'mouse' || zoomed) return;
		// A second finger is there to zoom.
		drag = event.isPrimary
			? { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0 }
			: undefined;
	}
	function onpointermove(event: PointerEvent) {
		if (drag?.id !== event.pointerId) return;
		drag = { ...drag, dx: event.clientX - drag.x, dy: event.clientY - drag.y };
	}
	function onpointerup() {
		const [across, below] = [sideways, down];
		drag = undefined;
		if (below > 100) close();
		else if (Math.abs(across) > 50) show(index + (across < 0 ? 1 : -1));
	}
</script>

<Dialog.Root open onOpenChange={(open: boolean) => !open && close()}>
	<Dialog.Content
		showCloseButton={false}
		{onkeydown}
		bind:ref={content}
		onOpenAutoFocus={focusView}
		onCloseAutoFocus={(event: Event) => event.preventDefault()}
		class="dark inset-0 flex max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none bg-black p-0 text-foreground ring-0 sm:max-w-none data-open:zoom-in-100"
		style={down ? `opacity: ${1 - Math.min(down / 400, 0.6)}` : undefined}
	>
		<div class="flex h-15 shrink-0 items-center justify-between px-3">
			<Dialog.Title class="px-1 text-sm font-normal tabular-nums">
				{m.photo_position({ number: index + 1, total: photos.total })}
			</Dialog.Title>
			<!-- On phones only the icons show, to fit in one row. -->
			<div class="flex items-center gap-1">
				<FavoriteButton
					favorite={Boolean(photo && favorites.has(photo))}
					disabled={!photo}
					onclick={() => photo && onfavorite(photo)}
				/>
				<div class="relative">
					<Button variant="ghost" class="max-sm:w-9 max-sm:px-0" onclick={share}>
						{#if copied}
							<CheckIcon />
						{:else}
							<ShareIcon />
						{/if}
						<span class="max-sm:sr-only">{m.photo_share()}</span>
					</Button>
					<!-- Below the button, so that the row does not move. -->
					<div
						role="status"
						class="pointer-events-none absolute top-full left-1/2 z-10 mt-2 -translate-x-1/2"
					>
						{#if copied}
							<p
								class="rounded-md bg-popover px-3 py-1.5 text-sm whitespace-nowrap text-popover-foreground"
							>
								{m.photo_link_copied()}
							</p>
						{/if}
					</div>
				</div>
				<Button
					variant="ghost"
					class="max-sm:w-9 max-sm:px-0"
					aria-expanded={showDetails}
					aria-controls="photo-details"
					onclick={() => (showDetails = !showDetails)}
				>
					<InfoIcon />
					<span class="max-sm:sr-only">{m.photo_details()}</span>
				</Button>
				<Button
					href={photo && downloadAddress(photo.id)}
					download
					disabled={!photo}
					variant="ghost"
					class="max-sm:w-9 max-sm:px-0"
				>
					<DownloadIcon />
					<span class="max-sm:sr-only">{m.photo_download()}</span>
				</Button>
				<Dialog.Close>
					{#snippet child({ props })}
						<Button {...props} variant="ghost" size="icon" aria-label={m.photo_close()}>
							<XIcon class="size-5" />
						</Button>
					{/snippet}
				</Dialog.Close>
			</div>
		</div>

		<div class="relative flex min-h-0 flex-1">
			<div
				role="presentation"
				class="relative min-w-0 flex-1 overflow-hidden"
				style:touch-action={zoomed ? 'auto' : 'pinch-zoom'}
				{onpointerdown}
				{onpointermove}
				{onpointerup}
				onpointercancel={() => (drag = undefined)}
				{@attach watchZoom}
			>
				{#each near as place (place)}
					{const item = $derived(photos.at(place))}
					<div
						class={[
							'absolute inset-0 sm:px-16',
							!drag && 'transition-transform duration-250 ease-out motion-reduce:transition-none'
						]}
						style:transform="translate3d(calc({(place - index) * 100}% + {sideways}px), {down}px, 0)"
						aria-hidden={place !== index}
					>
						{#if item}
							<!-- The small copy is there at once and stays behind until the large one is here. -->
							<img
								src={item.previewUrl ?? item.thumbUrl}
								alt={m.photo_number({ number: place + 1 })}
								draggable="false"
								class="size-full bg-contain bg-center bg-no-repeat object-contain select-none"
								style:background-image={item.thumbUrl && `url("${item.thumbUrl}")`}
							/>
						{:else}
							<div class="flex size-full items-center justify-center text-sm text-muted-foreground">
								{photos.failed ? m.photos_failed() : m.loading()}
							</div>
						{/if}
					</div>
				{/each}
				<!-- Phones have the swipe. -->
				<Button
					variant="secondary"
					size="icon-lg"
					class="absolute top-1/2 left-3 -translate-y-1/2 active:not-aria-[haspopup]:-translate-y-1/2 max-sm:sr-only"
					aria-label={m.photo_previous()}
					disabled={index === 0}
					onclick={() => show(index - 1)}
				>
					<ChevronLeftIcon class="size-5" />
				</Button>
				<Button
					variant="secondary"
					size="icon-lg"
					class="absolute top-1/2 right-3 -translate-y-1/2 active:not-aria-[haspopup]:-translate-y-1/2 max-sm:sr-only"
					aria-label={m.photo_next()}
					disabled={index === photos.total - 1}
					onclick={() => show(index + 1)}
				>
					<ChevronRightIcon class="size-5" />
				</Button>
			</div>
			{#if showDetails && photo}
				<aside
					id="photo-details"
					aria-label={m.photo_details()}
					class="overflow-y-auto overscroll-contain bg-card p-5 max-sm:absolute max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-h-3/4 max-sm:rounded-t-2xl sm:w-80 sm:shrink-0"
				>
					<PhotoDetails {photo} />
				</aside>
			{/if}
		</div>

		<div class="shrink-0 pb-[env(safe-area-inset-bottom)]">
			{#if photos.total > 1}
				<FilmStrip {photos} {index} onselect={show} />
			{/if}
		</div>
	</Dialog.Content>
</Dialog.Root>
