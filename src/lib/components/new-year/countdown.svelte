<script lang="ts">
	import SkipForwardIcon from '@lucide/svelte/icons/skip-forward';
	import { prefersReducedMotion } from 'svelte/motion';
	import { createApi } from '#lib/api.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { localized } from '#lib/localized.js';
	import { albumWall, turnOf } from '#lib/new-year/album-wall.js';
	import { countdown, newYear, party } from '#lib/new-year/when.js';
	import { m } from '#lib/paraglide/messages.js';

	/**
	 * The last minute of the year on the whole screen, and the fireworks after it.
	 * `seconds`: from midnight, so below zero before it.
	 */
	let { seconds, onclose }: { seconds: () => number; onclose: () => void } = $props();

	let dialog: HTMLDialogElement;
	let leaving = $state(false);
	let second = $state(countdown);
	let albums = $state.raw<{ name: string; photo: HTMLImageElement }[]>([]);

	const name = $derived(second > 0 && turnOf(albums, second)?.name);
	/** Screen readers hear it now and then, not every second. */
	const spoken = $derived.by(() => {
		if (second <= 0) return m.new_year_greeting({ year: newYear });
		const mark = [10, 30, countdown].find((mark) => second <= mark)!;
		return m.new_year_left({ seconds: mark, year: newYear });
	});

	/** The covers of the newest albums. Without them the numbers have the colours of the logo. */
	async function fetchAlbums() {
		const { data } = await createApi(location.origin).v1.albums.get({ query: { limit: 12 } });
		albums = (data?.albums ?? []).flatMap((album) => {
			if (!album.coverUrl) return [];
			const photo = new Image();
			photo.src = album.coverUrl;
			return { name: localized(album.name, album.nameEn), photo };
		});
	}

	function open(element: HTMLDialogElement) {
		dialog = element;
		// What is open on the page below, such as a photo in full screen, hears nothing of it. Otherwise
		// Esc or a press here would close that too.
		for (const type of ['keydown', 'pointerdown', 'focusin'])
			element.addEventListener(type, (event) => event.stopPropagation());
		element.showModal();
		fetchAlbums().catch(() => {});
	}

	function leave() {
		if (leaving) return;
		leaving = true;
		// The page comes back through it.
		const fade = dialog.animate({ opacity: 0 }, { duration: 400, fill: 'forwards' });
		fade.onfinish = () => dialog.close();
	}

	function run(canvas: HTMLCanvasElement) {
		const draw = albumWall(canvas.getContext('2d')!, prefersReducedMotion.current);
		// Not at once: the dialog around it opens after this.
		let frame = requestAnimationFrame(function next() {
			frame = requestAnimationFrame(next);
			const now = seconds();
			second = Math.max(0, Math.min(countdown, Math.ceil(-now)));
			draw(
				now,
				albums.map(({ photo }) => photo)
			);
			if (now >= party - 0.5) leave();
		});
		return () => cancelAnimationFrame(frame);
	}
</script>

<!-- An open photo or menu turns presses off for the whole page, which would reach in here. -->
<dialog
	class="pointer-events-auto m-0 size-full max-h-none max-w-none touch-none overflow-hidden overscroll-contain bg-background text-foreground"
	aria-label={m.new_year_countdown({ year: newYear })}
	oncancel={(event) => {
		event.preventDefault();
		leave();
	}}
	{onclose}
	{@attach open}
>
	<canvas class="size-full" aria-hidden="true" {@attach run}></canvas>
	<p class="sr-only" aria-live="polite">{spoken}</p>
	<div
		class="absolute inset-x-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] flex items-center gap-3 sm:inset-x-6"
	>
		{#if name}
			<p
				class="flex h-11 min-w-0 items-center rounded-lg border bg-background px-3.5 font-medium sm:text-lg"
			>
				<span class="truncate">{name}</span>
			</p>
		{/if}
		<Button
			size="lg"
			class="ml-auto h-11 bg-foreground text-background hover:bg-foreground/85"
			onclick={leave}
		>
			<SkipForwardIcon data-icon="inline-start" />
			{m.new_year_skip()}
			<kbd class="font-sans opacity-70 pointer-coarse:hidden">Esc</kbd>
		</Button>
	</div>
</dialog>
