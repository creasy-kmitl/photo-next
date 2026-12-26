<script lang="ts">
	import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
	import type { SvelteSet } from 'svelte/reactivity';
	import type { AlbumPhoto, AlbumPhotos } from '#lib/album-photos.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import PhotoTile from './photo-tile.svelte';

	type Props = {
		photos: AlbumPhotos;
		/** `rows`: whole photos in rows of equal height. `squares`: all cropped. `columns`: like bricks. */
		layout: 'rows' | 'squares' | 'columns';
		/** Show only this many, and load no more. */
		limit?: number;
		href: (photo: AlbumPhoto) => string;
		onopen: (index: number) => void;
		/** The chosen photos, or undefined while nobody is choosing. */
		selection?: SvelteSet<string>;
	};
	let { photos, layout, limit, href, onopen, selection }: Props = $props();

	const shown = $derived(limit ? photos.shown.slice(0, limit) : photos.shown);
	const more = $derived(!limit && shown.length < photos.total);

	/** Very long panoramas and screenshots would make a row of their own too thin or too high. */
	const ratio = ({ width, height }: AlbumPhoto) =>
		width && height ? Math.min(Math.max(width / height, 0.5), 3) : 1.5;

	const shape = (photo: AlbumPhoto) => {
		if (layout === 'rows') return `--ratio: ${ratio(photo).toFixed(4)}`;
		if (layout === 'columns') return `grid-row-end: span ${Math.round(12 / ratio(photo))}`;
	};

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
	<div class={layout}>
		{#each shown as photo, index (photo.id)}
			<PhotoTile
				{photo}
				{index}
				href={href(photo)}
				style={shape(photo)}
				class="tile"
				selecting={Boolean(selection)}
				selected={selection?.has(photo.id) ?? false}
				onopen={() => onopen(index)}
				onselect={(chosen) => selection?.[chosen ? 'add' : 'delete'](photo.id)}
			/>
		{/each}
	</div>
</div>
{#if more}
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
		{#key shown.length}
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
	.squares {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.25rem;
	}
	.squares > :global(.tile) {
		aspect-ratio: 1;
		border-radius: 0.375rem;
	}
	/* A photo as high as it is wide takes 12 rows. */
	.columns {
		--columns: 2;
		display: grid;
		grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
		grid-auto-rows: calc(100cqw / var(--columns) / 12);
		grid-auto-flow: dense;
		margin: -0.25rem;
	}
	.columns > :global(.tile) {
		margin: 0.25rem;
		border-radius: 0.75rem;
	}
	@container (min-width: 40rem) {
		.rows {
			--height: 11rem;
			gap: 0.5rem;
		}
		.squares {
			grid-template-columns: repeat(6, minmax(0, 1fr));
			gap: 0.5rem;
		}
		.columns {
			--columns: 3;
		}
	}
</style>
