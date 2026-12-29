<script lang="ts">
	import { onMount } from 'svelte';
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import ScanFaceIcon from '@lucide/svelte/icons/scan-face';
	import DownloadIcon from '@lucide/svelte/icons/download';
	import XIcon from '@lucide/svelte/icons/x';
	import type { AlbumPhoto, AlbumPhotos } from '#lib/album-photos.svelte.js';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import FaceFrames from '#lib/components/faces/face-frames.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { createApi } from '#lib/api.js';
	import { downloadAddress } from '#lib/download-photos.js';
	import type { Favorites } from '#lib/favorites.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import DetailsSheet from './details-sheet.svelte';
	import FilmStrip from './film-strip.svelte';
	import FavoriteButton from './favorite-button.svelte';
	import ShareButton from './share-button.svelte';
	import ViewerPhoto from './viewer-photo.svelte';

	type Props = {
		photos: AlbumPhotos;
		/** The photo to start with. */
		start: number;
		/** The name of the album, at the top and for the app that a photo is shared to. */
		album: string;
		/** The address of a photo, for the link to share. */
		href: (photo: AlbumPhoto) => string;
		favorites: Favorites;
		onfavorite: (photo: AlbumPhoto) => void;
		/** Another photo has been on screen for a moment. */
		onshow: (index: number) => void;
		onclose: (index: number) => void;
		/** For an album in which people can search by face. */
		faces?: {
			/** The slug of the album. */
			album: string;
			/** Whether the person may do it. If not, it tells them what is missing. */
			allowed: (photo: AlbumPhoto) => boolean;
			/** `face`: its place in the photo's list of faces. `picture`: a small picture of it. */
			onchoose: (photo: AlbumPhoto, face: number, picture: string) => void;
			onproblem: (text: string) => void;
		};
	};
	let { photos, start, album, href, favorites, onfavorite, onshow, onclose, faces }: Props =
		$props();

	// svelte-ignore state_referenced_locally
	let index = $state(start);
	let settled: ReturnType<typeof setTimeout> | undefined;

	const photo = $derived(photos.at(index));
	const near = $derived([index - 1, index, index + 1].filter((i) => i >= 0 && i < photos.total));

	function show(next: number) {
		if (next < 0 || next >= photos.total) return;
		index = next;
		choosing = undefined;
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

	/** The faces in the photo on screen, while people choose one of them. */
	let choosing = $state.raw<{ x: number; y: number; width: number; height: number }[]>();
	let finding = $state(false);
	async function chooseFace() {
		if (!faces || !photo || !faces.allowed(photo)) return;
		const asked = photo;
		finding = true;
		const { data } = await createApi(location.origin)
			.internal.albums({ album: faces.album })
			.photos({ photo: asked.id })
			.faces.get()
			.catch(() => ({ data: null }));
		finding = false;
		if (photo?.id !== asked.id) return;
		if (data?.faces.length) choosing = data.faces;
		else faces.onproblem(data ? m.faces_none_in_photo() : m.faces_failed());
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
		onEscapeKeydown={(event: KeyboardEvent) => {
			// First back to the photo.
			if (choosing) event.preventDefault();
			choosing = undefined;
		}}
		bind:ref={content}
		onOpenAutoFocus={focusView}
		onCloseAutoFocus={(event: Event) => event.preventDefault()}
		class="dark inset-0 flex max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none bg-black p-0 text-foreground ring-0 sm:max-w-none data-open:zoom-in-100"
		style={down ? `opacity: ${1 - Math.min(down / 400, 0.6)}` : undefined}
	>
		<div class="flex h-15 shrink-0 items-center justify-between px-3">
			<!-- The name gives way to the buttons, and the number is never cut. -->
			<div class="flex min-w-0 flex-col px-1">
				<Dialog.Title class="truncate text-sm leading-6" title={album}>{album}</Dialog.Title>
				<Dialog.Description class="text-xs whitespace-nowrap tabular-nums">
					{m.photo_position({ number: index + 1, total: photos.total })}
				</Dialog.Description>
			</div>
			<!-- On phones only the icons show, to fit in one row. -->
			<div class="flex shrink-0 items-center gap-1">
				<FavoriteButton
					favorite={Boolean(photo && favorites.has(photo))}
					disabled={!photo}
					onclick={() => photo && onfavorite(photo)}
				/>
				<ShareButton
					title={album}
					href={photo && href(photo)}
					variant="ghost"
					class="max-sm:w-9 max-sm:px-0"
					iconOnPhones
				/>
				<DetailsSheet {photo} />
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
							{#snippet frames(ratio: number)}
								<FaceFrames
									faces={choosing ?? []}
									{ratio}
									picture={item.previewUrl ?? item.thumbUrl ?? ''}
									onchoose={(face: number, picture: string) => faces?.onchoose(item, face, picture)}
								/>
							{/snippet}
							<ViewerPhoto
								photo={item}
								alt={m.photo_number({ number: place + 1 })}
								over={choosing && place === index ? frames : undefined}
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
		</div>

		{#if faces}
			<!-- As high in both states, so that the photo stays where it is. -->
			<div class="flex h-16 shrink-0 items-center justify-center gap-3 px-3">
				{#if choosing}
					<p class="text-sm font-medium" role="status">{m.faces_choose()}</p>
					<Button variant="secondary" size="sm" onclick={() => (choosing = undefined)}>
						<XIcon data-icon="inline-start" />
						{m.cancel()}
					</Button>
				{:else}
					<Button variant="secondary" disabled={!photo || finding} onclick={chooseFace}>
						<ButtonIcon icon={ScanFaceIcon} busy={finding} />
						{m.faces_photo()}
					</Button>
				{/if}
			</div>
		{/if}
		<div class="shrink-0 pb-[env(safe-area-inset-bottom)]">
			{#if photos.total > 1}
				<FilmStrip {photos} {index} onselect={show} />
			{/if}
		</div>
	</Dialog.Content>
</Dialog.Root>
