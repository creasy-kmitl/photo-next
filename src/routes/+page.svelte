<script lang="ts">
	import { tick } from 'svelte';
	import ImagesIcon from '@lucide/svelte/icons/images';
	import { afterNavigate, goto } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import { albumAddress, readAlbumAddress } from '#lib/album-address.js';
	import riding from '#lib/assets/riding.svg';
	import ridingStill from '#lib/assets/riding-still.svg';
	import unplugged from '#lib/assets/unplugged.svg';
	import unpluggedStill from '#lib/assets/unplugged-still.svg';
	import { albumSorts, type AlbumSort } from '#lib/album-sort.js';
	import AlbumCard from '#lib/components/album-card.svelte';
	import AlbumSearch from '#lib/components/album-search.svelte';
	import AlbumSortMenu from '#lib/components/album-sort-menu.svelte';
	import AlbumYearMenu from '#lib/components/album-year-menu.svelte';
	import LoadingScene from '#lib/components/loading-scene.svelte';
	import MovingPicture from '#lib/components/moving-picture.svelte';
	import PageHead from '#lib/components/page-head.svelte';
	import Pagination from '#lib/components/pagination.svelte';
	import SiteFooter from '#lib/components/site-footer.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { localized } from '#lib/localized.js';
	import { atOnce, slowNavigation } from '#lib/slow-navigation.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { topBar } from '#lib/top-bar.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let query = $state(page.url.searchParams.get('q') ?? '');
	let timer: ReturnType<typeof setTimeout> | undefined;

	const noAlbums = $derived(!data.filtered && !data.albums.length);

	// The newest choice, also while its list is still loading. The next choice builds on it.
	const latest = $derived(
		navigating.to?.route.id === '/' ? readAlbumAddress(navigating.to.url) : data
	);

	// Another list of albums. Going to another page is covered by the layout. The old list fades at
	// once, so the picture is only for a wait that is really long.
	const sameList: Parameters<typeof slowNavigation>[0] = (from, to) =>
		from?.route.id === '/' && to.route.id === '/';
	const waiting = slowNavigation(sameList, atOnce);
	const slow = slowNavigation(sameList, 1000);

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
		query = data.q;
	});
</script>

<svelte:window onclickcapture={followLink} />

<!-- What someone searched for is not a page of its own. -->
<PageHead
	description={m.footer()}
	path={albumAddress({
		q: '',
		category: data.category,
		sort: albumSorts[0],
		page: data.page
	})}
	listed={!data.q}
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
			filter={data}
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
			<div class="flex items-center gap-2">
				<div class="min-w-0 flex-1" {@attach watchBox}>
					<AlbumSearch
						bind:query
						bind:input={pageInput}
						filter={data}
						onsearch={(delay: number) => show({}, delay)}
					/>
				</div>
				<!-- With only one year there is nothing to choose. -->
				{#if data.years.length > 1 || data.year}
					<AlbumYearMenu
						years={data.years}
						year={latest.year}
						onselect={(year: number | undefined) => show({ year })}
					/>
				{/if}
				<AlbumSortMenu sort={latest.sort} onselect={(sort: AlbumSort) => show({ sort })} />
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
					{#each data.categories as { slug, name, nameEn } (slug)}
						{@render categoryLink(slug, localized(name, nameEn))}
					{/each}
				</nav>
			</div>
		{/if}

		<!-- Never hidden, so that showFirstResults() can always tell where the list starts. -->
		<div bind:this={results}>
			<!-- Always here for screen readers. While empty, it takes no space. -->
			<div role="status" class={slow.current ? 'flex justify-center py-10' : 'absolute'}>
				{#if slow.current}
					<LoadingScene />
				{/if}
			</div>

			<!-- Hidden and not removed, so that the pictures do not load again if the list stays. -->
			<div
				class={[
					'flex flex-col gap-5 transition-opacity duration-200',
					waiting.current && 'opacity-40',
					slow.current && 'hidden'
				]}
			>
				{#if data.albums.length}
					<div class="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
						{#each data.albums as album, index (album.slug)}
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

				{#if data.pages > 1}
					<div class="mt-6">
						<Pagination
							page={latest.page}
							pages={data.pages}
							address={(page: number) => address({ page })}
						/>
					</div>
				{/if}
			</div>
		</div>
	</main>

	<SiteFooter user={data.user} />
</div>
