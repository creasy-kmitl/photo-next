<script lang="ts">
	import { innerHeight, innerWidth } from 'svelte/reactivity/window';
	import { fade } from 'svelte/transition';
	import { cameraSettings } from '#lib/camera-settings.js';
	import Logo from '#lib/components/logo.svelte';
	import QrCode from '#lib/components/qr-code.svelte';
	import type { Exif } from '#lib/exif.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { defaultBadgeSize } from '#lib/slideshow-settings.js';

	import PhotoCredit from './photo-credit.svelte';

	/** The strip below a photo in the slideshow, like the frame that some cameras print on a photo. */
	type Props = {
		album: string;
		logoUrl: string | null;
		/** Where the QR code leads. Without it, there is no code. */
		url: string | undefined;
		/** Undefined until it is here. The strip then shows the album alone. */
		photo:
			{ camera: Exif; uploader: { name: string; avatarUrl: string | null } | null } | undefined;
		/** From 0 to 1, between the lowest and the tallest. */
		size: number;
		onresize: (size: number) => void;
		/** Hides the handle, but it still works. */
		resting: boolean;
	};
	let { album, logoUrl, url, photo, size, onresize, resting }: Props = $props();

	// The width of the code. The lowest has room for the logo and the texts, and can still be scanned.
	// The tallest leaves most of the screen to the photo and enough width to the texts.
	const height = $derived(innerHeight.current ?? 0);
	const width = $derived(innerWidth.current ?? 0);
	/** On a phone the texts are below each other. */
	const lowest = $derived(Math.max(width < 640 ? 112 : 96, height * 0.1));
	const tallest = $derived(Math.max(lowest, Math.min(height * 0.3, width * 0.38)));
	const at = (size: number) => lowest + (tallest - lowest) * size;
	const code = $derived(at(size));
	/** For the logo and the texts. It follows the screen, but not the height of the strip. */
	const base = $derived(at(defaultBadgeSize));

	const resize = (to: number) => onresize(Math.min(1, Math.max(0, to)));
	let grabbed: { y: number; code: number } | undefined;
	function grab(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (!event.isPrimary || event.button) return;
		event.currentTarget.setPointerCapture(event.pointerId);
		grabbed = { y: event.clientY, code };
	}
	function drag(event: PointerEvent) {
		if (!grabbed || !event.isPrimary || tallest === lowest) return;
		// With the space above and below it, the strip is a quarter taller than the code.
		const wanted = grabbed.code + (grabbed.y - event.clientY) / 1.25;
		resize((wanted - lowest) / (tallest - lowest));
	}
	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'ArrowUp') resize(size + 0.1);
		else if (event.key === 'ArrowDown') resize(size - 0.1);
		else if (event.key === 'Home') resize(0);
		else if (event.key === 'End') resize(1);
		else return;
		event.preventDefault();
	}

	const locale = getLocale() === 'th' ? 'th-TH' : 'en-GB';
	const settings = $derived(photo ? cameraSettings(photo.camera, locale).join('  ') : '');
	const gear = $derived([photo?.camera.camera, photo?.camera.lens].filter(Boolean).join(' · '));
</script>

<!--
	Always white, so that phones can read the code. Only the code grows with the strip.
-->
<div
	data-badge
	style:--code="{code}px"
	style:--base="{base}px"
	class="relative flex shrink-0 items-center gap-[calc(var(--space)*1.5)] bg-white p-(--space) pb-[max(var(--space),env(safe-area-inset-bottom))] pl-[calc(var(--base)/8)] text-black [--space:calc(var(--code)/8)]"
>
	<!-- Not focused by the mouse, so that the space bar still pauses the slideshow after a drag. -->
	<div
		role="slider"
		tabindex="0"
		aria-label={m.slideshow_badge_height()}
		aria-orientation="vertical"
		aria-valuemin={0}
		aria-valuemax={100}
		aria-valuenow={Math.round(size * 100)}
		onpointerdown={grab}
		onpointermove={drag}
		onlostpointercapture={() => (grabbed = undefined)}
		onmousedown={(event) => event.preventDefault()}
		{onkeydown}
		class="group absolute inset-x-0 -top-3 flex h-7 cursor-ns-resize touch-none justify-center pt-4 outline-none"
	>
		<span
			class={[
				'h-1 w-10 rounded-full bg-neutral-400 transition-opacity duration-300 group-hover:bg-neutral-600 group-focus-visible:bg-black group-focus-visible:opacity-100 group-focus-visible:ring-3 group-focus-visible:ring-black/30 motion-reduce:transition-none',
				resting && 'opacity-0'
			]}
		></span>
	</div>
	<div
		class="flex min-h-(--code) min-w-0 flex-1 flex-col justify-center gap-x-[calc(var(--base)/4)] gap-y-1 text-[max(0.75rem,min(calc(var(--base)*0.115),3.3vw))] leading-snug sm:flex-row sm:items-center sm:justify-between"
	>
		<div class="flex min-w-0 items-center gap-2.5 sm:gap-[calc(var(--base)/8)]">
			{#if logoUrl}
				<img
					src={logoUrl}
					alt=""
					class="h-[min(calc(var(--base)*0.45),11vw)] max-w-[calc(var(--base)*0.9)] shrink-0 object-contain sm:h-[calc(var(--base)*0.5)]"
				/>
			{:else}
				<Logo class="h-[min(calc(var(--base)*0.4),10vw)] sm:h-[calc(var(--base)*0.35)]" />
			{/if}
			<div class="min-w-0">
				<p
					class="line-clamp-2 text-[max(0.875rem,min(calc(var(--base)*0.17),3.8vw))] leading-snug font-semibold"
				>
					{album}
				</p>
			</div>
		</div>
		{#if photo && (photo.uploader || settings || gear)}
			{#key photo}
				<div
					class="flex min-w-0 flex-col gap-1 sm:max-w-3/5 sm:shrink-0 sm:flex-row sm:items-center sm:gap-[calc(var(--base)/4)]"
					in:fade
				>
					{#if photo.uploader}
						<PhotoCredit
							person={photo.uploader}
							class="sm:max-w-1/2 sm:shrink-0"
							avatarClass="size-7 sm:size-[calc(var(--base)*0.3)] **:data-[slot=avatar-fallback]:bg-neutral-200 **:data-[slot=avatar-fallback]:text-neutral-700"
							labelClass="text-neutral-600"
						/>
					{/if}
					{#if settings || gear}
						<div class="min-w-0 sm:text-right">
							{#if settings}
								<p class="font-semibold whitespace-pre-wrap">{settings}</p>
							{/if}
							{#if gear}
								<!-- One line in a low strip on a phone, where two would push it up. -->
								<p
									class={[
										size > defaultBadgeSize ? 'line-clamp-2' : 'truncate',
										'text-neutral-600'
									]}
								>
									{gear}
								</p>
							{/if}
						</div>
					{/if}
				</div>
			{/key}
		{/if}
	</div>
	{#if url}
		<div class="size-(--code) shrink-0">
			<QrCode text={url} label={m.slideshow_qr()} />
		</div>
	{/if}
</div>
