<script lang="ts">
	import { flushSync, tick } from 'svelte';
	import ImagesIcon from '@lucide/svelte/icons/images';
	import ScanFaceIcon from '@lucide/svelte/icons/scan-face';
	import SearchIcon from '@lucide/svelte/icons/search';
	import { afterNavigate, goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { arriving } from '#lib/arriving.svelte.js';
	import { albumAddress, readAlbumAddress } from '#lib/album-address.js';
	import riding from '#lib/assets/riding.svg';
	import ridingStill from '#lib/assets/riding-still.svg';
	import unplugged from '#lib/assets/unplugged.svg';
	import unpluggedStill from '#lib/assets/unplugged-still.svg';
	import { albumSorts, type AlbumSort } from '#lib/album-sort.js';
	import AlbumCard from '#lib/components/album-card.svelte';
	import AlbumSkeletons from '#lib/components/album-skeletons.svelte';
	import AlbumSearch from '#lib/components/album-search.svelte';
	import AlbumMenu from '#lib/components/album-menu.svelte';
	import LoginDialog from '#lib/components/album/login-dialog.svelte';
	import FaceSearch from '#lib/components/faces/face-search.svelte';
	import MovingPicture from '#lib/components/moving-picture.svelte';
	import PageHead from '#lib/components/page-head.svelte';
	import Pagination from '#lib/components/pagination.svelte';
	import SiteFooter from '#lib/components/site-footer.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { foundFaces, type FoundAlbum } from '#lib/found-faces.svelte.js';
	import { localized } from '#lib/localized.js';
	import { atOnce, longWait } from '#lib/slow-navigation.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { topBar } from '#lib/top-bar.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let query = $state(page.url.searchParams.get('q') ?? '');
	let timer: ReturnType<typeof setTimeout> | undefined;

	const list = arriving(() => data.list);
	/** The albums on the page. Undefined on a first visit from another page, until they are here. */
	const shown = $derived(list.last);
	const noAlbums = $derived(shown && !shown.filtered && !shown.albums.length);

	// The address changes at once, before its list is here. The next choice builds on it.
	const latest = $derived(readAlbumAddress(page.url));
	const waiting = longWait(() => !list.current, atOnce);

	/** The address of a search for what is in the box now. Any change starts again at page 1. */
	const address = (change: Partial<Parameters<typeof albumAddress>[0]> = {}) =>
		albumAddress({
			q: query.trim(),
			category: latest.category,
			year: latest.year,
			sort: latest.sort,
			...change
		});

	function show(change: Parameters<typeof address>[0] = {}, delay = 0) {
		clearTimeout(timer);
		timer = setTimeout(() => {
			timer = undefined;
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
			void goto(address(change), { replace: true, reset: false }).then(showFirstResults);
		}, delay);
	}

	const faces = $derived(shown?.faces);
	/** Also while nobody knows yet, so that the row does not change once the albums are here. */
	const withFaces = $derived(!faces || faces.total > 0);
	let findingMe = $state(false);
	let askingToLogIn = $state(false);
	async function found(albums: FoundAlbum[], face: string) {
		foundFaces.keepAll(albums, face);
		await goto(resolve('/my-photos'));
	}

	// Phones have room for the button to search by face or for the box, not for both.
	let boxOpen = $state(false);
	const typing = $derived(boxOpen || Boolean(query));
	function openBox() {
		// At once, or phones do not open their keyboard.
		flushSync(() => (boxOpen = true));
		pageInput?.focus();
	}

	// While the search box is out of sight, the bar at the top has one. Both hold the same text.
	let boxGone = $state(false);
	let pageInput = $state<HTMLInputElement | null>(null);
	let barInput = $state<HTMLInputElement | null>(null);
	let results = $state<HTMLElement>();
	let categoryRow = $state<HTMLElement>();
	let chosenInBar = $state(false);

	function watchBox(box: HTMLElement) {
		const seen = ([{ isIntersecting }]: IntersectionObserverEntry[]) => {
			if (isIntersecting) {
				chosenInBar = false;
				// The box in the bar is about to go. Typing carries on in the one on the page.
				if (barInput && document.activeElement === barInput) {
					flushSync(() => (boxOpen = true));
					const { selectionStart, selectionEnd } = barInput;
					pageInput?.focus({ preventScroll: true });
					pageInput?.setSelectionRange(selectionStart, selectionEnd);
				}
			}
			boxGone = !isIntersecting;
		};
		// The bar covers the top 60px.
		const observer = new IntersectionObserver(seen, { rootMargin: '-60px 0px 0px' });
		observer.observe(box);
		return () => observer.disconnect();
	}

	/** After a choice in the bar, go up to where the list starts, just below the categories. */
	async function showFirstResults() {
		if (!chosenInBar || !boxGone) return;
		await tick();
		if (!results) return;
		const top = results.getBoundingClientRect().top - 120;
		if (top < 0) scrollBy({ top, behavior: 'instant' });
	}

	function stopWaiting() {
		clearTimeout(timer);
		timer = undefined;
	}

	// A link already carries what is in the box, so it replaces a search that is about to start.
	// This runs at the click, because SvelteKit starts to change the page only a moment later.
	let queryAtClick: string | undefined;
	function followLink(event: MouseEvent) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		if (!(event.target instanceof Element && event.target.closest('a[href]'))) return;
		chosenInBar = boxGone && categoryRow?.contains(event.target) === true;
		stopWaiting();
		queryAtClick = query;
	}

	// While someone types, the box is ahead of the page. After any other navigation, follow the page.
	afterNavigate(({ type }) => {
		if (type === 'goto') return;
		if (type === 'link') void showFirstResults();
		const typedSince = type === 'link' && queryAtClick !== undefined && query !== queryAtClick;
		queryAtClick = undefined;
		if (typedSince) {
			// Search for it on the new page, unless that is about to happen.
			if (timer === undefined) show();
			return;
		}
		stopWaiting();
		query = latest.q;
	});
</script>

<svelte:window onclickcapture={followLink} />

<!-- What someone searched for is not a page of its own. -->
<PageHead
	description={m.footer()}
	path={albumAddress({
		q: '',
		category: latest.category,
		sort: albumSorts[0],
		page: latest.page
	})}
	listed={!latest.q}
/>

{#snippet categoryLink(slug: string, name: string)}
	<Button
		href={address({ category: slug })}
		variant="outline"
		class="bg-transparent aria-[current]:bg-foreground aria-[current]:text-background"
		aria-current={slug === latest.category ? 'true' : undefined}
		data-sveltekit-reset={false}
	>
		{name}
	</Button>
{/snippet}

<!-- Without scroll anchoring: it follows an album to its place in a new list, away from the top. -->
<div class="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 [overflow-anchor:none] sm:px-6">
	{#snippet barSearch()}
		<AlbumSearch
			small
			bind:query
			bind:input={barInput}
			filter={latest}
			onsearch={(delay: number) => {
				chosenInBar = true;
				show({}, delay);
			}}
		/>
	{/snippet}
	<SiteHeader user={data.user} search={boxGone ? barSearch : undefined} />

	<!-- After a choice in the bar, a short list still leaves room to scroll it up to the bar. -->
	<main
		class={['flex flex-1 flex-col gap-6 pt-3 pb-16', chosenInBar && 'min-h-[calc(100dvh+8rem)]']}
	>
		<h1 class="sr-only">{m.albums_title()}</h1>
		{#if !noAlbums}
			<div class="flex items-center gap-2" {@attach watchBox}>
				{#if withFaces}
					<Button
						size="lg"
						disabled={!faces}
						class={[
							'h-11 text-base max-sm:min-w-0 max-sm:flex-1 sm:px-5',
							typing && 'max-sm:hidden'
						]}
						onclick={() => (data.user ? (findingMe = true) : (askingToLogIn = true))}
					>
						<ScanFaceIcon data-icon="inline-start" class="size-5" />
						<!-- Cut off with very large text, or the row is wider than the phone. -->
						<span class="truncate">{m.faces_home()}</span>
					</Button>
					<Button
						variant="outline"
						size="icon"
						class={['size-11 bg-transparent sm:hidden', typing && 'hidden']}
						aria-label={m.albums_search()}
						onclick={openBox}
					>
						<SearchIcon />
					</Button>
				{/if}
				<div
					class={['min-w-0 flex-1', withFaces && !typing && 'max-sm:hidden']}
					onfocusin={() => (boxOpen = true)}
					onfocusout={({ currentTarget, relatedTarget }) => {
						// Pressing the button that empties the box is not leaving it.
						if (!(relatedTarget instanceof Node && currentTarget.contains(relatedTarget)))
							boxOpen = false;
					}}
				>
					<AlbumSearch
						bind:query
						bind:input={pageInput}
						filter={latest}
						onsearch={(delay: number) => show({}, delay)}
					/>
				</div>
				<AlbumMenu
					sort={latest.sort}
					onsort={(sort: AlbumSort) => show({ sort })}
					years={shown?.years ?? []}
					year={latest.year}
					onyear={(year: number | undefined) => show({ year })}
				/>
			</div>

			<!-- Stops below the bar and then moves along with it, with 12px around each row. The margin
			     takes back the space below, so that the albums are as far away as before. -->
			<div
				bind:this={categoryRow}
				data-top-bar
				class={[
					'sticky top-15 z-40 -mb-3 pb-3 transition-[translate] duration-200 ease-out full-width-background motion-reduce:transition-none',
					boxGone && 'full-width-line',
					topBar.away && '-translate-y-27 motion-reduce:translate-y-0'
				]}
			>
				<nav
					aria-label={m.albums_category()}
					class="-mx-4 -my-1 flex shrink-0 [scrollbar-width:none] gap-2 overflow-x-auto px-4 py-1 sm:-mx-0.5 sm:px-0.5"
				>
					{@render categoryLink('', m.albums_all())}
					{#if shown}
						{#each shown.categories as { slug, name, nameEn } (slug)}
							{@render categoryLink(slug, localized(name, nameEn))}
						{/each}
					{:else}
						{#each [6, 5, 7] as width (width)}
							<Skeleton class="h-9 shrink-0" style="width: {width}rem" />
						{/each}
					{/if}
				</nav>
			</div>
		{/if}

		<!-- Never hidden, so that showFirstResults() can always tell where the list starts. -->
		<div bind:this={results}>
			<!-- Always here, because screen readers only announce what changes inside it. -->
			<p class="sr-only" role="status">{waiting.current ? m.loading() : ''}</p>
			{#if waiting.current}
				<AlbumSkeletons count={shown?.albums.length} />
			{/if}
			<!-- Hidden and not removed, so that the pictures do not load again if the list stays. -->
			<div class={['flex flex-col gap-5', waiting.current && 'hidden']}>
				{#if !shown}
					<!-- Nothing yet. The empty places above come a moment later. -->
				{:else if shown.albums.length}
					<div class="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
						{#each shown.albums as album, index (album.slug)}
							<AlbumCard {album} first={index === 0} />
						{/each}
					</div>
				{:else if noAlbums}
					<Empty.Root class="flex-none rounded-2xl border">
						<Empty.Header>
							<Empty.Media>
								<MovingPicture
									picture={{ moving: riding, still: ridingStill }}
									class="aspect-520/370 w-72"
								/>
							</Empty.Media>
							<Empty.Title>{m.albums_none()}</Empty.Title>
							<Empty.Description>{m.albums_none_hint()}</Empty.Description>
						</Empty.Header>
					</Empty.Root>
				{:else}
					<Empty.Root class="flex-none rounded-2xl border" role="status">
						<Empty.Header>
							<Empty.Media>
								<MovingPicture
									picture={{ moving: unplugged, still: unpluggedStill }}
									class="h-44 w-auto"
								/>
							</Empty.Media>
							<Empty.Title>{m.albums_not_found()}</Empty.Title>
						</Empty.Header>
						<Empty.Content>
							<Button href="/" variant="outline">
								<ImagesIcon data-icon="inline-start" />
								{m.albums_show_all()}
							</Button>
						</Empty.Content>
					</Empty.Root>
				{/if}

				{#if shown && shown.pages > 1}
					<div class="mt-6">
						<Pagination
							page={latest.page}
							pages={shown.pages}
							address={(page: number) => address({ page })}
						/>
					</div>
				{/if}
			</div>
		</div>
	</main>

	<SiteFooter user={data.user} />
</div>

{#if findingMe && faces}
	<FaceSearch
		albums={faces}
		pictures={faces.covers}
		onfound={found}
		onlogin={() => ((findingMe = false), (askingToLogIn = true))}
		onclose={() => (findingMe = false)}
	/>
{/if}
{#if askingToLogIn}
	<LoginDialog bind:open={askingToLogIn} returnTo={address()} reason="faces" />
{/if}
