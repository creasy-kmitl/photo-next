<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
	import type { AlbumPhoto, AlbumPhotos } from '#lib/album-photos.svelte.js';
	import type { Favorites } from '#lib/favorites.svelte.js';
	import PhotoMenu from '#lib/components/photo-menu.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Spinner } from '#lib/components/ui/spinner/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { masonry, type PhotoLayout } from '#lib/photo-layout.js';
	import { nearEnd, PhotoPicker } from '#lib/photo-picker.js';
	import type { PhotoSelection } from '#lib/photo-selection.js';
	import PhotoTile from './photo-tile.svelte';
	import ShortcutsDialog from './shortcuts-dialog.svelte';

	type Props = {
		photos: AlbumPhotos;
		/** Other photos are on their way. */
		waiting: boolean;
		layout: PhotoLayout;
		href: (photo: AlbumPhoto) => string;
		onopen: (index: number) => void;
		/** The chosen photos, or undefined while nobody is choosing. */
		selection?: PhotoSelection;
		/** Someone chose a photo while nobody was choosing. */
		onstart: () => PhotoSelection;
		onstop: () => void;
		favorites: Favorites;
		/** Shows the heart on every photo. */
		showHearts: boolean;
		onfavorite: (photo: AlbumPhoto) => void;
		/** What a right click offers for the photos at these places, while people are choosing. */
		menu: Snippet<[number[]]>;
	};
	let {
		photos,
		waiting,
		layout,
		href,
		onopen,
		selection,
		onstart,
		onstop,
		favorites,
		showHearts,
		onfavorite,
		menu
	}: Props = $props();

	/** Very long panoramas and screenshots would be too thin or too high in a column. */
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
		if (!placed) return;
		const place = (size: 'narrow' | 'wide') => {
			const { column, above, gaps } = placed[size].places[index];
			return `--${size}-column: ${column}; --${size}-above: ${above.toFixed(4)}; --${size}-gaps: ${gaps}`;
		};
		return `--ratio: ${ratio(photo).toFixed(4)}; ${place('narrow')}; ${place('wide')}`;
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

	let list: HTMLElement;
	let showingShortcuts = $state(false);
	let menuOpen = $state(false);
	let menuPlaces = $state.raw<number[]>([]);

	// Other photos are at these places now.
	let before = untrack(() => photos);
	$effect.pre(() => {
		if (photos === before) return;
		before = photos;
		menuOpen = false;
	});

	const picker = new PhotoPicker({
		list: () => list,
		photos: () => photos,
		waiting: () => waiting,
		selection: () => selection,
		start: () => onstart(),
		stop: () => onstop(),
		open: (place) => onopen(place),
		help: () => (showingShortcuts = true),
		// Below the bar.
		view: () => ({ top: 116, bottom: innerHeight })
	});
	export const placeOf = (element: Element | null) => picker.placeOf(element);
	export const focus = (place: number) => picker.focus(place);
</script>

<svelte:window onkeydown={picker.onkeydown} />

<!-- While nobody is choosing, a right click is the browser's, to save or open the picture. -->
<PhotoMenu {picker} bind:open={menuOpen} bind:places={menuPlaces} disabled={!selection}>
	{#snippet items()}{@render menu(menuPlaces)}{/snippet}
	{#snippet children(trigger)}
		<!-- With Shift, a click would also mark the texts from the last one to here. -->
		<div
			{...trigger}
			{@attach (element: HTMLElement) => void (list = element)}
			class="@container"
			role="presentation"
			onmousedown={(event) => event.shiftKey && event.preventDefault()}
		>
			<div
				class={placed ? 'columns' : 'squares'}
				style:--narrow-height={height('narrow')}
				style:--wide-height={height('wide')}
			>
				{#each photos.shown as photo, index (photo.id)}
					<PhotoTile
						{photo}
						{index}
						href={href(photo)}
						style={style(photo, index)}
						class="tile rounded-album"
						selecting={Boolean(selection)}
						selected={selection?.has(index) ?? false}
						aimed={menuOpen &&
							menuPlaces.length === 1 &&
							menuPlaces[0] === index &&
							!selection?.has(index)}
						favorite={favorites.has(photo)}
						showHeart={showHearts}
						onfavorite={() => onfavorite(photo)}
						onpress={(event: MouseEvent) => picker.press(index, event)}
						ontoggle={() => picker.toggle(index)}
					/>
				{/each}
			</div>
		</div>
	{/snippet}
</PhotoMenu>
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
			<!-- Seen by people who scroll faster than the photos arrive. -->
			<div class="flex h-16 items-end justify-center" {@attach nearEnd(photos.more)}>
				<Spinner class="size-6 text-muted-foreground" aria-label={m.loading()} />
			</div>
		{/key}
	{/if}
{/if}

{#if showingShortcuts}
	<ShortcutsDialog bind:open={showingShortcuts} />
{/if}

<style>
	.squares {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.625rem;
	}
	.squares > :global(.tile) {
		aspect-ratio: 1;
	}
	/* A tall photo keeps more of its upper part, where the heads are. */
	.squares > :global(.tile img) {
		object-position: 50% 15%;
	}
	/* Every photo is as wide as its column. photo-layout.ts has chosen the column and what is above. */
	.columns {
		--columns: 2;
		--gap: 0.625rem;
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
	}
	@container (min-width: 40rem) {
		.squares {
			grid-template-columns: repeat(5, minmax(0, 1fr));
			gap: 0.875rem;
		}
		.columns {
			--columns: 3;
			--gap: 0.875rem;
			height: var(--wide-height);
		}
		.columns > :global(.tile) {
			--column: var(--wide-column);
			--above: var(--wide-above);
			--gaps: var(--wide-gaps);
		}
	}
</style>
