<script lang="ts">
	import { tick } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import ListChecksIcon from '@lucide/svelte/icons/list-checks';
	import { afterNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { AlbumPhotos, type AlbumPhoto } from '#lib/album-photos.svelte.js';
	import shooting from '#lib/assets/shooting.svg';
	import shootingStill from '#lib/assets/shooting-still.svg';
	import AlbumAbout from '#lib/components/album/album-about.svelte';
	import LayoutMenu from '#lib/components/album/layout-menu.svelte';
	import PhotoGrid from '#lib/components/album/photo-grid.svelte';
	import PhotoViewer from '#lib/components/album/photo-viewer.svelte';
	import SelectionBar from '#lib/components/album/selection-bar.svelte';
	import MovingPicture from '#lib/components/moving-picture.svelte';
	import SiteFooter from '#lib/components/site-footer.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { localized } from '#lib/localized.js';
	import { m } from '#lib/paraglide/messages.js';
	import { photoLayoutCookie, type PhotoLayout } from '#lib/photo-layout.js';
	import { topBar } from '#lib/top-bar.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const album = $derived(data.album);
	const name = $derived(localized(album.name, album.nameEn));

	const photos = $derived(
		new AlbumPhotos(
			album.slug,
			data.section,
			data.first,
			...(data.opened ? [data.opened.page] : [])
		)
	);

	function address({ section = data.section, photo = '' }: { section?: string; photo?: string }) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- only used to write the address
		const query = new URLSearchParams();
		if (section) query.set('section', section);
		if (photo) query.set('photo', photo);
		return `/album/${encodeURIComponent(album.slug)}${query.size ? `?${query}` : ''}`;
	}
	const photoAddress = (photo: AlbumPhoto) => address({ photo: photo.id });

	// The address decides which photo is open. Before any press, that is the one the server found.
	const open = $derived(page.state.photo === undefined ? data.opened : page.state.photo);
	let openedHere = false;

	function openPhoto(index: number) {
		openedHere = true;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
		void goto(photoAddress(photos.at(index)!), { shallow: true, state: { photo: { index } } });
	}
	function follow(index: number) {
		const photo = photos.at(index);
		if (!open || !photo) return;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
		void goto(photoAddress(photo), { shallow: true, replace: true, state: { photo: { index } } });
	}
	async function close(index: number) {
		if (openedHere) history.back();
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
		else await goto(address({}), { shallow: true, replace: true, state: { photo: null } });
		openedHere = false;
		// Back in the list, show where people are now.
		await photos.needUpTo(index);
		await tick();
		const id = photos.at(index)?.id;
		const tile = id && document.querySelector<HTMLElement>(`[data-photo="${CSS.escape(id)}"]`);
		if (!tile) return;
		const { top, bottom } = tile.getBoundingClientRect();
		if (top < 120 || bottom > innerHeight) tile.scrollIntoView({ block: 'center' });
		tile.focus({ preventScroll: true });
	}

	// The row of sections stays in its own place on the page until it reaches the top. There it sits
	// below the bar, or takes the bar's place while that is away. `top` does this and not a shift, as
	// a shift would also move the row while it is still in its own place.
	let rowPlace = $state(Infinity);
	let ownPlace: HTMLElement | undefined;
	const lookAtRow = () => (rowPlace = ownPlace?.getBoundingClientRect().top ?? Infinity);
	const watchRow = (element: HTMLElement) => {
		ownPlace = element;
		lookAtRow();
	};
	const rowAtTop = $derived(rowPlace < (topBar.away ? 0 : 48));

	let layout = $derived(data.layout);
	async function changeLayout(next: PhotoLayout) {
		// For a year. The server reads it for the next page.
		document.cookie = `${photoLayoutCookie}=${next}; path=/; max-age=31536000; samesite=lax`;
		// Further down the page, the first photo in full view stays where it is.
		const from = rowAtTop ? 108 : Infinity;
		const tile = [...(results?.querySelectorAll('[data-photo]') ?? [])].find(
			(photo) => photo.getBoundingClientRect().top >= from
		);
		const before = tile?.getBoundingClientRect().top ?? 0;
		layout = next;
		await tick();
		if (!tile) return;
		scrollBy({ top: tile.getBoundingClientRect().top - before, behavior: 'instant' });
		topBar.ignoreScroll();
	}

	let selection = $state<SvelteSet<string>>();
	let results = $state<HTMLElement>();
	afterNavigate(({ shallow, type, from, to }) => {
		if (shallow) return;
		selection = undefined;
		if (type !== 'link' || from?.route.id !== to?.route.id || !results) return;
		// Another section starts at its first photo, right below the bar.
		const top = results.getBoundingClientRect().top - 120;
		if (top < 0) scrollBy({ top, behavior: 'instant' });
	});
</script>

<svelte:window onscroll={lookAtRow} onresize={lookAtRow} />

<svelte:head>
	<title>{name} · CreasyPhoto NEXT</title>
</svelte:head>

{#snippet sectionLink(slug: string, text: string, picture: string | null | undefined)}
	<Button
		href={address({ section: slug })}
		variant="outline"
		class={[
			'bg-transparent aria-[current]:bg-foreground aria-[current]:text-background',
			picture && 'pl-1'
		]}
		aria-current={slug === data.section ? 'true' : undefined}
		data-sveltekit-reset={false}
	>
		{#if picture}
			<!-- 4px from the edge of the button on all sides. -->
			<img src={picture} alt="" class="size-6.5 rounded-full bg-muted object-cover" />
		{/if}
		{text}
	</Button>
{/snippet}

<!-- Without scroll anchoring: changeLayout() already keeps the place. -->
<div class="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 [overflow-anchor:none] sm:px-6">
	<SiteHeader user={data.user} row={rowAtTop} />

	<main class="flex flex-1 flex-col gap-6 pt-3 pb-16">
		<AlbumAbout {album} />
		{#if album.photos}
			<div class="-my-3 h-0" {@attach watchRow}></div>
			<!-- The 12px above it are below the bar, so that nothing shows between the two on the move. -->
			<div
				data-top-bar
				class={[
					'sticky z-30 -my-3 flex items-center gap-3 py-3 transition-[top] duration-200 ease-out full-width-background motion-reduce:transition-none',
					rowAtTop && 'full-width-line',
					topBar.away ? 'top-0 motion-reduce:top-12' : 'top-12'
				]}
			>
				<nav
					aria-label={m.album_sections()}
					class="-my-1 -ml-4 flex min-w-0 flex-1 [scrollbar-width:none] gap-2 overflow-x-auto py-1 pl-4 sm:-ml-0.5 sm:pl-0.5"
				>
					{#if album.sections.length}
						{@render sectionLink('', m.albums_all(), album.coverUrl ?? album.sections[0].thumbUrl)}
						{#each album.sections as section (section.slug)}
							{@render sectionLink(
								section.slug,
								localized(section.name, section.nameEn),
								section.thumbUrl
							)}
						{/each}
					{/if}
				</nav>
				<LayoutMenu {layout} onselect={changeLayout} />
				<!-- Keeps its place while people choose, so that the sections do not move. -->
				<Button
					variant="outline"
					class={['bg-transparent', selection && 'invisible']}
					onclick={() => (selection = new SvelteSet())}
				>
					<ListChecksIcon data-icon="inline-start" />
					{m.photos_select()}
				</Button>
			</div>
			<div bind:this={results}>
				<PhotoGrid {photos} {layout} {selection} href={photoAddress} onopen={openPhoto} />
			</div>
		{:else}
			<Empty.Root class="flex-none rounded-2xl border">
				<Empty.Header>
					<Empty.Media>
						<MovingPicture
							picture={{ moving: shooting, still: shootingStill }}
							class="h-44 w-auto"
						/>
					</Empty.Media>
					<Empty.Title>{m.album_empty()}</Empty.Title>
					<Empty.Description>{m.album_empty_hint()}</Empty.Description>
				</Empty.Header>
			</Empty.Root>
		{/if}
	</main>

	<SiteFooter user={data.user} />
</div>

{#if open}
	<PhotoViewer {photos} start={open.index} href={photoAddress} onshow={follow} onclose={close} />
{/if}
{#if selection}
	<SelectionBar {selection} onclose={() => (selection = undefined)} />
{/if}
