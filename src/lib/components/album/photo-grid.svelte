<script lang="ts">
	import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
	import { tick } from 'svelte';
	import type { AlbumPhoto, AlbumPhotos } from '#lib/album-photos.svelte.js';
	import type { Favorites } from '#lib/favorites.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { isArrowKey, neighbour, type ArrowKey } from '#lib/neighbour.js';
	import { m } from '#lib/paraglide/messages.js';
	import { masonry, type PhotoLayout } from '#lib/photo-layout.js';
	import type { PhotoSelection } from '#lib/photo-selection.js';
	import PhotoTile from './photo-tile.svelte';
	import ShortcutsDialog from './shortcuts-dialog.svelte';

	type Props = {
		photos: AlbumPhotos;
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
	};
	let {
		photos,
		layout,
		href,
		onopen,
		selection,
		onstart,
		onstop,
		favorites,
		showHearts,
		onfavorite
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
	const tiles = () => [...list.querySelectorAll<HTMLElement>('[data-photo]')];
	/** The place of the photo that this element belongs to. */
	export function placeOf(element: Element | null) {
		const tile = element?.closest<HTMLElement>('[data-photo]');
		return tile && list.contains(tile) ? tiles().indexOf(tile) : undefined;
	}
	export function focus(place: number) {
		const tile = tiles()[place];
		// While people choose, the photo is a label and its checkbox has the focus.
		(tile?.querySelector<HTMLElement>('[role=checkbox]') ?? tile)?.focus({ preventScroll: true });
		return tile;
	}

	/** The photo that was used last. A range starts here, and so do the arrow keys. */
	let last: number | undefined;

	function toggle(place: number) {
		(selection ?? onstart()).toggle(place);
		last = place;
	}
	function press(place: number, event: MouseEvent) {
		const one = event.metaKey || event.ctrlKey;
		// The browser has its own use for this one.
		if (event.altKey && !selection) return;
		event.preventDefault();
		event.stopPropagation();
		if (!selection && !one && !event.shiftKey) onopen(place);
		else {
			const chosen = selection ?? onstart();
			if (event.shiftKey) chosen.extendTo(place, last);
			else chosen.toggle(place);
			// The arrow keys go on from here. Safari does not do this by itself.
			void tick().then(() => focus(place));
		}
		last = place;
	}

	const boxes = () => tiles().map((tile) => tile.getBoundingClientRect());

	async function move(from: number | undefined, key: ArrowKey, extend: boolean) {
		let next: number | undefined;
		if (from === undefined) {
			// From the last photo if it is in view, or else the first one that is, below the bar.
			const inView = boxes().map(({ top, bottom }) => top >= 116 && bottom <= innerHeight);
			next = last !== undefined && inView[last] ? last : Math.max(0, inView.indexOf(true));
		} else {
			next = neighbour(boxes(), from, key);
			if (next === undefined && key === 'ArrowDown' && photos.shown.length < photos.total) {
				await photos.more();
				await tick();
				if (placeOf(document.activeElement) !== from) return;
				next = neighbour(boxes(), from, key);
			}
		}
		if (next === undefined) return;
		if (extend) (selection ?? onstart()).extendTo(next, from);
		else selection?.startAt(next);
		last = next;
		await tick();
		focus(next)?.scrollIntoView({ block: 'nearest' });
	}

	let showingShortcuts = $state(false);

	/** Whether this is the key with that letter or sign. With Thai letters on, only its place on the keyboard tells. */
	const isKey = (event: KeyboardEvent, key: string, code: string) =>
		/^[ -~]$/.test(event.key) ? event.key.toLowerCase() === key : event.code === code;

	function onkeydown(event: KeyboardEvent) {
		const { key, shiftKey, altKey, repeat } = event;
		const target = event.target instanceof Element ? event.target : document.body;
		if (event.isComposing || !photos.total) return;
		if (target.closest('input, textarea, [contenteditable]')) return;
		if (document.querySelector('[role=dialog], [role=menu]')) return;

		if ((event.metaKey || event.ctrlKey) && !shiftKey && !altKey && isKey(event, 'a', 'KeyA')) {
			// Not the texts of the page.
			event.preventDefault();
			if (!repeat) (selection ?? onstart()).all(photos.total);
			return;
		}
		if (event.metaKey || event.ctrlKey || altKey) return;

		const place = placeOf(target);
		if (key === 'Enter' && selection && place !== undefined) {
			// A checkbox does nothing with this key.
			event.preventDefault();
			last = place;
			onopen(place);
		} else if (event.defaultPrevented) return;
		else if (key === 'Escape' && selection) onstop();
		else if (key === ' ' && !selection && place !== undefined) {
			// The checkbox does this by itself, once there is one.
			event.preventDefault();
			toggle(place);
		} else if (isArrowKey(key)) {
			// Until people have come to the photos, up and down scroll the page.
			const sideways = key === 'ArrowLeft' || key === 'ArrowRight';
			if (place === undefined && !selection && (!sideways || target !== document.body)) return;
			event.preventDefault();
			void move(place, key, shiftKey);
		} else if (shiftKey && isKey(event, '?', 'Slash')) {
			event.preventDefault();
			showingShortcuts = true;
		}
	}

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

<svelte:window {onkeydown} />

<!-- With Shift, a click would also mark the texts from the last one to here. -->
<div
	bind:this={list}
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
				favorite={favorites.has(photo)}
				showHeart={showHearts}
				onfavorite={() => onfavorite(photo)}
				onpress={(event: MouseEvent) => press(index, event)}
				ontoggle={() => toggle(index)}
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
