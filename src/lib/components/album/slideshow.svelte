<script lang="ts">
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import PauseIcon from '@lucide/svelte/icons/pause';
	import PlayIcon from '@lucide/svelte/icons/play';
	import XIcon from '@lucide/svelte/icons/x';
	import { SvelteMap } from 'svelte/reactivity';
	import type { AlbumPhotos } from '#lib/album-photos.svelte.js';
	import { createApi } from '#lib/api.js';
	import SteadyLabel from '#lib/components/steady-label.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { localized } from '#lib/localized.js';
	import { m } from '#lib/paraglide/messages.js';
	import { randomOrder } from '#lib/random-order.js';
	import {
		readSlideshowSettings,
		saveSlideshowSettings,
		type SlideshowSettings
	} from '#lib/slideshow-settings.js';
	import SlideshowBadge from './slideshow-badge.svelte';
	import SlideshowSettingsMenu from './slideshow-settings-menu.svelte';

	/** Shows all photos of the list in full screen, one after the other in a random order. */
	type Props = {
		photos: AlbumPhotos;
		album: { name: string; nameEn: string | null; logoUrl: string | null; hidden: boolean };
		/** Path of the album, for the QR code. */
		href: string;
		onclose: () => void;
	};
	let { photos, album, href, onclose }: Props = $props();

	const name = $derived(localized(album.name, album.nameEn));
	/** A hidden album opens only for staff, so a code would lead everyone else nowhere. */
	const url = $derived(album.hidden ? undefined : new URL(href, location.origin).href);

	const alone = $derived(photos.total < 2);
	let playing = $state(true);
	let settings = $state.raw(readSlideshowSettings());
	/** Until the next photo, in milliseconds. */
	// svelte-ignore state_referenced_locally
	let left = $state(settings.seconds * 1000);

	type Slide = { id: string; index: number; url: string };
	/** The photos so far, for the way back. */
	let shown = $state.raw<Slide[]>([]);
	let place = $state(-1);
	const slide = $derived<Slide | undefined>(shown[place]);
	/** Shorter after a press, which should answer at once. */
	let fadeTime = $state(800);

	// svelte-ignore state_referenced_locally
	const order = randomOrder(photos.total);
	/** The next new photo. It is here already, so that it never appears half loaded. */
	let next: Slide | undefined;
	/** The next photo should come as soon as it is here, whether or not it plays. */
	let wanted = true;
	let closed = false;

	async function load(url: string) {
		const image = new Image();
		image.src = url;
		try {
			await image.decode();
			return true;
		} catch {
			return false;
		}
	}
	async function fetchDetails(id: string) {
		const { data } = await createApi(location.origin).v1.photos({ photo: id }).get();
		return data;
	}
	type Details = NonNullable<Awaited<ReturnType<typeof fetchDetails>>>;
	/** What the badge says about a photo, by its ID. */
	const details = new SvelteMap<string, Details>();
	async function loadDetails(id: string | undefined) {
		if (!id || !settings.badge || details.has(id)) return;
		try {
			const found = await fetchDetails(id);
			if (found) details.set(id, found);
		} catch {
			// The badge then shows the album alone.
		}
	}
	async function findNext() {
		while (!closed) {
			const index = order.next().value;
			await photos.need(index);
			const photo = photos.at(index);
			const url = photo && (photo.previewUrl ?? photo.thumbUrl);
			if (url && (await load(url))) {
				next = { id: photo.id, index, url };
				void loadDetails(photo.id);
				if (wanted) forward();
				return;
			}
			// This one cannot be shown now. Not at once to another, or it would never rest while offline.
			await new Promise((done) => setTimeout(done, 2000));
		}
	}
	function show(at: number) {
		place = at;
		left = settings.seconds * 1000;
		wanted = false;
	}
	function forward() {
		if (place < shown.length - 1) return show(place + 1);
		if (!next) return void (wanted = true);
		shown = [...shown, next];
		next = undefined;
		show(shown.length - 1);
		if (!alone) void findNext();
	}
	function step(by: 1 | -1) {
		if (alone || (by < 0 && place < 1)) return;
		fadeTime = 200;
		if (by > 0) forward();
		else show(place - 1);
		// A button that can no longer be pressed would keep the keys to itself.
		if (place < 1) content?.focus({ preventScroll: true });
	}
	function changeSettings(changed: SlideshowSettings) {
		if (changed.seconds !== settings.seconds) left = changed.seconds * 1000;
		settings = changed;
		saveSlideshowSettings(changed);
		void loadDetails(slide?.id);
		void loadDetails(next?.id);
	}

	let before = 0;
	function tick() {
		const now = performance.now();
		const passed = now - before;
		before = now;
		if (!playing || !slide || alone || document.hidden) return;
		left = Math.max(0, left - passed);
		if (left) return;
		fadeTime = 800;
		forward();
	}

	// The buttons fade while it plays, until something is pressed or the mouse moves.
	let resting = $state(false);
	let settingsOpen = $state(false);
	const buttonsHidden = $derived(resting && playing && !settingsOpen);
	let restTimer: ReturnType<typeof setTimeout> | undefined;
	function wake() {
		resting = false;
		clearTimeout(restTimer);
		restTimer = setTimeout(() => (resting = true), 3000);
	}
	function toggle() {
		playing = !playing;
		wake();
	}

	/** Phones turn their screen off when nobody touches it. Some cannot be asked not to. */
	let screenLock: WakeLockSentinel | undefined;
	async function keepScreenOn() {
		if (document.hidden || !('wakeLock' in navigator)) return;
		try {
			const lock = await navigator.wakeLock.request('screen');
			if (closed) await lock.release();
			else screenLock = lock;
		} catch {
			// The battery is low, for example. The photos go on without it.
		}
	}

	onMount(() => {
		void findNext();
		void keepScreenOn();
		wake();
		before = performance.now();
		const clock = setInterval(tick, 100);
		return () => {
			closed = true;
			clearInterval(clock);
			clearTimeout(restTimer);
			void screenLock?.release();
		};
	});

	let content = $state<HTMLElement | null>(null);
	/** Not the first button, which Safari would then show with a ring. */
	function focusView(event: Event) {
		event.preventDefault();
		content?.focus({ preventScroll: true });
	}
	function onkeydown(event: KeyboardEvent) {
		wake();
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		if (event.key === 'ArrowLeft') step(-1);
		else if (event.key === 'ArrowRight') step(1);
		// On a button, the space bar already presses that button.
		else if (event.key === ' ' && event.target === content) toggle();
		else return;
		event.preventDefault();
	}

	// Out of reach while they cannot be seen, so that the first touch only brings them back.
	const bar = $derived([
		'absolute inset-x-0 px-3 transition-opacity duration-300 has-focus-visible:pointer-events-auto has-focus-visible:opacity-100 motion-reduce:transition-none',
		buttonsHidden && 'pointer-events-none opacity-0'
	]);
</script>

<!-- The browser lets go of the screen each time the page is out of sight. -->
<svelte:document onvisibilitychange={keepScreenOn} />

<Dialog.Root open onOpenChange={(open: boolean) => !open && onclose()}>
	<Dialog.Content
		bind:ref={content}
		showCloseButton={false}
		{onkeydown}
		onpointermove={wake}
		onpointerdown={wake}
		onOpenAutoFocus={focusView}
		onCloseAutoFocus={(event: Event) => event.preventDefault()}
		class={[
			'dark inset-0 flex max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none bg-black p-0 text-foreground ring-0 sm:max-w-none data-open:zoom-in-100',
			buttonsHidden && 'cursor-none'
		]}
	>
		<div class="relative min-h-0 flex-1">
			{#if slide}
				{#key place}
					<img
						src={slide.url}
						alt={m.photo_number({ number: slide.index + 1 })}
						draggable="false"
						class="absolute inset-0 size-full object-contain select-none"
						in:fade={{ duration: fadeTime }}
						out:fade={{ duration: fadeTime }}
					/>
				{/key}
			{:else}
				<p
					role="status"
					class="flex size-full items-center justify-center text-sm text-muted-foreground"
				>
					{photos.failed ? m.photos_failed() : m.loading()}
				</p>
			{/if}

			<div
				class={[
					bar,
					'top-0 flex h-24 items-start justify-between bg-linear-to-b from-black/70 to-transparent pt-3'
				]}
			>
				<!-- The badge already shows the name. -->
				<Dialog.Title
					class={['min-w-0 truncate px-1 text-sm leading-9', settings.badge && 'invisible']}
					title={name}
				>
					{name}
				</Dialog.Title>
				<Dialog.Close>
					{#snippet child({ props })}
						<Button {...props} variant="ghost" size="icon" aria-label={m.photo_close()}>
							<XIcon class="size-5" />
						</Button>
					{/snippet}
				</Dialog.Close>
			</div>

			<div
				class={[
					bar,
					settings.badge ? 'pb-3' : 'pb-[max(0.75rem,env(safe-area-inset-bottom))]',
					'bottom-0 grid grid-cols-[1fr_auto_1fr] items-center gap-2 bg-linear-to-t from-black/80 via-black/50 to-transparent pt-12'
				]}
			>
				<!-- The time left, as a number and as a ring that runs out. -->
				<div class="relative size-9 justify-self-end" aria-hidden="true" data-countdown>
					{#if !alone}
						<svg viewBox="0 0 36 36" fill="none" stroke-width="2" class="size-full -rotate-90">
							<circle cx="18" cy="18" r="15" class="stroke-white/25" />
							<circle
								cx="18"
								cy="18"
								r="15"
								pathLength="1"
								stroke-dasharray="1"
								stroke-dashoffset={1 - left / (settings.seconds * 1000)}
								class="stroke-white"
							/>
						</svg>
						<span class="absolute inset-0 grid place-items-center text-xs tabular-nums">
							{Math.ceil(left / 1000)}
						</span>
					{/if}
				</div>
				<div class="flex items-center gap-1">
					<Button
						variant="ghost"
						size="icon"
						aria-label={m.photo_previous()}
						disabled={place < 1}
						onclick={() => step(-1)}
					>
						<ChevronLeftIcon class="size-5" />
					</Button>
					<Button variant="ghost" class="max-sm:w-9 max-sm:px-0" disabled={alone} onclick={toggle}>
						{#if playing}
							<PauseIcon />
						{:else}
							<PlayIcon />
						{/if}
						<SteadyLabel
							options={[m.slideshow_pause(), m.slideshow_play()]}
							current={playing ? m.slideshow_pause() : m.slideshow_play()}
							class="max-sm:sr-only"
						/>
					</Button>
					<Button
						variant="ghost"
						size="icon"
						aria-label={m.photo_next()}
						disabled={alone}
						onclick={() => step(1)}
					>
						<ChevronRightIcon class="size-5" />
					</Button>
				</div>
				<div class="justify-self-start">
					<SlideshowSettingsMenu {settings} bind:open={settingsOpen} onchange={changeSettings} />
				</div>
			</div>
		</div>
		{#if settings.badge}
			<SlideshowBadge
				album={name}
				logoUrl={album.logoUrl}
				{url}
				photo={slide && details.get(slide.id)}
				size={settings.badgeSize}
				onresize={(badgeSize: number) => changeSettings({ ...settings, badgeSize })}
				resting={buttonsHidden}
			/>
		{/if}
	</Dialog.Content>
</Dialog.Root>
