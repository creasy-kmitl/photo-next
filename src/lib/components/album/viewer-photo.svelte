<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { AlbumPhoto } from '#lib/album-photos.svelte.js';
	import { blurBehind } from '#lib/blur.js';
	import { fadeIn } from '#lib/fade-in.js';

	/** A photo in full screen. The small copy is there at once, blurred, until the large one is here. */
	type Props = {
		photo: AlbumPhoto;
		alt: string;
		/** Lies over the photo and is exactly as large. Gets its width divided by its height. */
		over?: Snippet<[number]>;
	};
	let { photo, alt, over }: Props = $props();

	const url = $derived(photo.previewUrl ?? photo.thumbUrl);
	/** What became of the picture at `url`. */
	let ended = $state.raw<{ url: string | null; well: boolean }>();
	const arrived = $derived(ended?.url === url && ended.well);
	const failed = $derived(ended?.url === url && !ended.well);
	const ratio = $derived(photo.width && photo.height ? photo.width / photo.height : undefined);
</script>

<div class="@container-size relative size-full">
	<!-- Exactly behind the photo, so that the blur ends where the photo does. -->
	<div
		class={[
			'absolute inset-0 m-auto overflow-hidden transition-[visibility] delay-300 duration-0',
			arrived && 'invisible'
		]}
		style:aspect-ratio={ratio}
		style:width={ratio && `min(100cqw, ${100 * ratio}cqh)`}
		aria-hidden="true"
		data-blur
	>
		{#if ratio}
			<div class="absolute inset-0" style={blurBehind(photo.blurUrl)}></div>
		{/if}
		{#if photo.thumbUrl && photo.thumbUrl !== url}
			<!-- A little larger than its place, because a blur gets thin at the edges. When the large
			     copy cannot be loaded, people see this one as it is. -->
			<img
				src={photo.thumbUrl}
				alt=""
				draggable="false"
				class={[
					'absolute inset-0 size-full object-contain select-none',
					!failed && 'scale-103 blur-sm sm:blur-md'
				]}
			/>
		{/if}
	</div>
	<img
		src={url}
		{alt}
		draggable="false"
		onload={() => (ended = { url, well: true })}
		onerror={() => (ended = { url, well: false })}
		{@attach fadeIn}
		class={[
			'absolute inset-0 size-full object-contain transition-opacity duration-300 select-none motion-reduce:transition-none',
			// Without the browser's mark for a broken picture.
			failed && photo.thumbUrl && photo.thumbUrl !== url && 'opacity-0'
		]}
	/>
	{#if over && ratio}
		<div
			class="absolute inset-0 m-auto"
			style:aspect-ratio={ratio}
			style:width="min(100cqw, {100 * ratio}cqh)"
		>
			{@render over(ratio)}
		</div>
	{/if}
</div>
