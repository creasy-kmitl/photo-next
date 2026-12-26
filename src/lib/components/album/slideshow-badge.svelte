<script lang="ts">
	import { fade } from 'svelte/transition';
	import { cameraSettings } from '#lib/camera-settings.js';
	import Logo from '#lib/components/logo.svelte';
	import QrCode from '#lib/components/qr-code.svelte';
	import type { Exif } from '#lib/exif.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	/** The strip below a photo in the slideshow, like the frame that some cameras print on a photo. */
	type Props = {
		album: string;
		logoUrl: string | null;
		/** Where the QR code leads. Without it, there is no code. */
		url: string | undefined;
		/** Undefined until it is here. The strip then shows the album alone. */
		photo: { camera: Exif; uploader: { name: string } | null } | undefined;
	};
	let { album, logoUrl, url, photo }: Props = $props();

	const locale = getLocale() === 'th' ? 'th-TH' : 'en-GB';
	const settings = $derived(photo ? cameraSettings(photo.camera, locale).join('  ') : '');
	const gear = $derived([photo?.camera.camera, photo?.camera.lens].filter(Boolean).join(' · '));
</script>

<!--
	Always white, so that phones can read the code. All sizes follow the size of the code, which grows
	with the screen: people read this from the back of a room.
-->
<div
	data-badge
	class="flex shrink-0 items-center gap-[calc(var(--space)*1.5)] bg-white p-(--space) pb-[max(var(--space),env(safe-area-inset-bottom))] text-black [--code:clamp(5.5rem,min(18vh,26vw),13rem)] [--space:calc(var(--code)/8)]"
>
	<div
		class="flex min-h-(--code) min-w-0 flex-1 flex-col justify-center gap-x-[calc(var(--space)*2)] gap-y-2 text-[max(0.75rem,calc(var(--code)*0.115))] leading-snug sm:flex-row sm:items-center sm:justify-between"
	>
		<div class="flex min-w-0 items-center gap-(--space)">
			{#if logoUrl}
				<img
					src={logoUrl}
					alt=""
					class="h-[calc(var(--code)*0.45)] max-w-[calc(var(--code)*0.9)] shrink-0 object-contain sm:h-[calc(var(--code)*0.65)]"
				/>
			{:else}
				<Logo class="h-[calc(var(--code)*0.4)] sm:h-[calc(var(--code)*0.35)]" />
			{/if}
			<div class="min-w-0">
				<p
					class="line-clamp-2 text-[max(0.875rem,calc(var(--code)*0.17))] leading-snug font-semibold"
				>
					{album}
				</p>
				{#if photo?.uploader}
					<p class="truncate text-neutral-600">
						{m.slideshow_credit({ name: photo.uploader.name })}
					</p>
				{/if}
			</div>
		</div>
		{#if settings || gear}
			{#key photo}
				<div class="min-w-0 shrink-0 max-sm:max-w-full sm:max-w-1/2 sm:text-right" in:fade>
					{#if settings}
						<p class="truncate font-semibold whitespace-pre">{settings}</p>
					{/if}
					{#if gear}
						<p class="truncate text-neutral-600">{gear}</p>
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
