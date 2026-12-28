<script lang="ts">
	import type { AlbumPhotos } from '#lib/album-photos.svelte.js';
	import { blurBehind } from '#lib/blur.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { lessMotion } from '#lib/less-motion.js';
	import { m } from '#lib/paraglide/messages.js';

	/** Small copies of all photos in the list in one row. The open one stays in the middle. */
	type Props = { photos: AlbumPhotos; index: number; onselect: (index: number) => void };
	let { photos, index, onselect }: Props = $props();

	/** From one photo to the next, in pixels: 52 wide and 6 between them. */
	const step = 58;

	let strip = $state<HTMLElement>();
	let width = $state(0);
	// svelte-ignore state_referenced_locally
	let scrolled = $state(index * step);
	/** Before the first photo and after the last, so that those can be in the middle too. */
	const side = $derived(Math.max(0, (width - step) / 2));

	// Only the photos in view and a few around them are on the page. The open one always is, because
	// it can have the keyboard focus.
	const first = $derived(Math.max(0, Math.floor((scrolled - side) / step) - 3));
	const last = $derived(
		Math.min(photos.total - 1, Math.ceil((scrolled + width - side) / step) + 3)
	);
	const places = $derived([
		...(index < first ? [index] : []),
		...Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i),
		...(index > last ? [index] : [])
	]);

	// Looked up before the page changes, because the photo with the focus can leave it then.
	let hadFocus = false;
	$effect.pre(() => {
		void index;
		hadFocus = strip?.contains(document.activeElement) ?? false;
	});

	let widthBefore = 0;
	$effect(() => {
		if (!strip || !width) return;
		const left = index * step;
		// At once when the strip appears or changes its size, and for a long way.
		const near = width === widthBefore && Math.abs(left - strip.scrollLeft) < width;
		widthBefore = width;
		const smooth = near && !matchMedia(lessMotion).matches;
		strip.scrollTo({ left, behavior: smooth ? 'smooth' : 'instant' });
		if (hadFocus) {
			strip.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true });
		}
	});

	// Waits for a short stop, so that a quick look at the far end does not fetch everything before it.
	$effect(() => {
		const [from, to] = [first, last];
		const list = photos;
		const timer = setTimeout(() => void Promise.all([list.need(from), list.need(to)]), 120);
		return () => clearTimeout(timer);
	});

	/** A mouse wheel only turns up and down. */
	function onwheel(event: WheelEvent & { currentTarget: HTMLElement }) {
		if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
			event.currentTarget.scrollLeft += event.deltaY;
		}
	}
</script>

<div
	bind:this={strip}
	bind:clientWidth={width}
	role="group"
	aria-label={m.photo_strip()}
	class="shrink-0 [scrollbar-width:none] overflow-x-auto overflow-y-hidden overscroll-contain"
	onscroll={(event) => (scrolled = event.currentTarget.scrollLeft)}
	{onwheel}
>
	<div class="relative h-19" style:width="{photos.total * step + 2 * side}px">
		{#each places as place (place)}
			{const photo = $derived(photos.at(place))}
			<Button
				variant="ghost"
				tabindex={place === index ? 0 : -1}
				aria-label={m.photo_number({ number: place + 1 })}
				aria-current={place === index ? 'true' : undefined}
				onclick={() => onselect(place)}
				class="absolute top-3 size-13 overflow-hidden rounded-md bg-muted p-0 opacity-50 transition-opacity hover:opacity-100 aria-[current]:opacity-100 aria-[current]:ring-2 aria-[current]:ring-white"
				style="left: {side + place * step + 3}px; {blurBehind(photo?.blurUrl ?? null) ?? ''}"
			>
				{#if photo}
					<img
						src={photo.thumbUrl ?? photo.previewUrl}
						alt=""
						draggable="false"
						decoding="async"
						class="size-full object-cover"
					/>
				{/if}
			</Button>
		{/each}
	</div>
</div>
