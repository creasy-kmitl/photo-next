<script lang="ts">
	import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
	import type { SvelteSet } from 'svelte/reactivity';
	import type { AlbumPhoto, AlbumPhotos } from '#lib/album-photos.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import PhotoTile from './photo-tile.svelte';

	type Props = {
		photos: AlbumPhotos;
		href: (photo: AlbumPhoto) => string;
		onopen: (index: number) => void;
		/** The chosen photos, or undefined while nobody is choosing. */
		selection?: SvelteSet<string>;
	};
	let { photos, href, onopen, selection }: Props = $props();

	/** Very long panoramas and screenshots would make a row of their own too thin or too high. */
	const ratio = ({ width, height }: AlbumPhoto) =>
		width && height ? Math.min(Math.max(width / height, 0.5), 3) : 1.5;

	// Starts well before the end comes into view, so that people rarely see it.
	function loadMore(end: HTMLElement) {
		const observer = new IntersectionObserver(
			([{ isIntersecting }]) => isIntersecting && void photos.more(),
			{ rootMargin: '1600px' }
		);
		observer.observe(end);
		return () => observer.disconnect();
	}
</script>

<div class="@container">
	<div class="rows">
		{#each photos.shown as photo, index (photo.id)}
			<PhotoTile
				{photo}
				{index}
				href={href(photo)}
				style="--ratio: {ratio(photo).toFixed(4)}"
				class="tile"
				selecting={Boolean(selection)}
				selected={selection?.has(photo.id) ?? false}
				onopen={() => onopen(index)}
				onselect={(chosen) => selection?.[chosen ? 'add' : 'delete'](photo.id)}
			/>
		{/each}
	</div>
</div>
{#if photos.shown.length < photos.total}
	{#if photos.failed}
		<div class="mt-6 flex flex-col items-center gap-3" role="alert">
			<p class="text-sm text-muted-foreground">{m.photos_failed()}</p>
			<Button variant="outline" onclick={photos.more}>
				<RotateCwIcon data-icon="inline-start" />
				{m.error_retry()}
			</Button>
		</div>
	{:else}
		<!-- A new one for every page, so that it looks again if the end is still close. -->
		{#key photos.shown.length}
			<div class="h-px" {@attach loadMore}></div>
		{/key}
	{/if}
{/if}

<style>
	/* Every photo grows by its own shape, so all in one row end up equally high. */
	.rows {
		--height: 6.5rem;
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
	}
	.rows > :global(.tile) {
		flex: var(--ratio) 1 calc(var(--ratio) * var(--height));
		aspect-ratio: var(--ratio);
		border-radius: 0.5rem;
	}
	/* Takes the rest of the last row, which would otherwise be stretched. */
	.rows::after {
		content: '';
		flex: 1000000 1 0;
	}
	@container (min-width: 40rem) {
		.rows {
			--height: 11rem;
			gap: 0.5rem;
		}
	}
</style>
