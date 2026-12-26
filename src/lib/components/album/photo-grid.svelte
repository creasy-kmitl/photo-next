<script lang="ts">
	import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
	import type { SvelteSet } from 'svelte/reactivity';
	import type { AlbumPhoto, AlbumPhotos } from '#lib/album-photos.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { masonry, type PhotoLayout } from '#lib/photo-layout.js';
	import PhotoTile from './photo-tile.svelte';

	type Props = {
		photos: AlbumPhotos;
		layout: PhotoLayout;
		href: (photo: AlbumPhoto) => string;
		onopen: (index: number) => void;
		/** The chosen photos, or undefined while nobody is choosing. */
		selection?: SvelteSet<string>;
	};
	let { photos, layout, href, onopen, selection }: Props = $props();

	/** Very long panoramas and screenshots would make a row of their own too thin or too high. */
	const ratio = ({ width, height }: AlbumPhoto) =>
		width && height ? Math.min(Math.max(width / height, 0.5), 3) : 1.5;

	// Placed for both numbers of columns, because only the browser knows how wide the page is.
	const narrow = 2;
	const wide = 3;
	const placed = $derived.by(() => {
		if (layout !== 'masonry') return;
		const ratios = photos.shown.map(ratio);
		return { narrow: masonry(ratios, narrow), wide: masonry(ratios, wide) };
	});
	const style = (photo: AlbumPhoto, index: number) => {
		const own = `--ratio: ${ratio(photo).toFixed(4)}`;
		if (!placed) return own;
		const place = (size: 'narrow' | 'wide') => {
			const { column, above, gaps } = placed[size].places[index];
			return `--${size}-column: ${column}; --${size}-above: ${above.toFixed(4)}; --${size}-gaps: ${gaps}`;
		};
		return `${own}; ${place('narrow')}; ${place('wide')}`;
	};
	/** As high as the longest column. */
	const height = (size: 'narrow' | 'wide') =>
		placed &&
		`max(${placed[size].columns
			.map(
				({ above, gaps }) =>
					`${above.toFixed(4)} * var(--width) + ${Math.max(0, gaps - 1)} * var(--gap)`
			)
			.join(', ')})`;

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
	<div
		class={placed ? 'columns' : 'rows'}
		style:--narrow-height={height('narrow')}
		style:--wide-height={height('wide')}
	>
		{#each photos.shown as photo, index (photo.id)}
			<PhotoTile
				{photo}
				{index}
				href={href(photo)}
				style={style(photo, index)}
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
	/* Every photo is as wide as its column. photo-layout.ts has chosen the column and what is above. */
	.columns {
		--columns: 2;
		--gap: 0.375rem;
		--width: calc((100cqw - (var(--columns) - 1) * var(--gap)) / var(--columns));
		position: relative;
		height: var(--narrow-height);
	}
	.columns > :global(.tile) {
		--column: var(--narrow-column);
		--above: var(--narrow-above);
		--gaps: var(--narrow-gaps);
		position: absolute;
		top: calc(var(--above) * var(--width) + var(--gaps) * var(--gap));
		left: calc(var(--column) * (var(--width) + var(--gap)));
		width: var(--width);
		aspect-ratio: var(--ratio);
		border-radius: 0.5rem;
	}
	@container (min-width: 40rem) {
		.rows {
			--height: 11rem;
			gap: 0.5rem;
		}
		.columns {
			--columns: 3;
			--gap: 0.5rem;
			height: var(--wide-height);
		}
		.columns > :global(.tile) {
			--column: var(--wide-column);
			--above: var(--wide-above);
			--gaps: var(--wide-gaps);
		}
	}
</style>
