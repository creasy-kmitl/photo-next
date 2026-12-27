<script lang="ts">
	import ImagesIcon from '@lucide/svelte/icons/images';
	import SearchIcon from '@lucide/svelte/icons/search';
	import XIcon from '@lucide/svelte/icons/x';
	import { afterNavigate, goto } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import { albumAddress, readAlbumAddress } from '#lib/album-address.js';
	import unplugged from '#lib/assets/unplugged.svg';
	import unpluggedStill from '#lib/assets/unplugged-still.svg';
	import { albumSorts, type AlbumSort } from '#lib/album-sort.js';
	import AlbumCard from '#lib/components/album-card.svelte';
	import AlbumSortMenu from '#lib/components/album-sort-menu.svelte';
	import AlbumYearMenu from '#lib/components/album-year-menu.svelte';
	import LoadingScene from '#lib/components/loading-scene.svelte';
	import MovingPicture from '#lib/components/moving-picture.svelte';
	import Pagination from '#lib/components/pagination.svelte';
	import SiteFooter from '#lib/components/site-footer.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as InputGroup from '#lib/components/ui/input-group/index.js';
	import { localized } from '#lib/localized.js';
	import { slowNavigation } from '#lib/slow-navigation.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let query = $state(page.url.searchParams.get('q') ?? '');
	let timer: ReturnType<typeof setTimeout> | undefined;

	const noAlbums = $derived(!data.filtered && !data.albums.length);

	// The newest choice, also while its list is still loading. The next choice builds on it.
	const latest = $derived(
		navigating.to?.route.id === '/' ? readAlbumAddress(navigating.to.url) : data
	);

	// Another list of albums. Going to another page is covered by the layout.
	const slow = slowNavigation((from, to) => from?.route.id === '/' && to.route.id === '/');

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
			void goto(address(change), { replace: true, reset: false });
		}, delay);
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
		stopWaiting();
		queryAtClick = query;
	}

	// While someone types, the box is ahead of the page. After any other navigation, follow the page.
	afterNavigate(({ type }) => {
		if (type === 'goto') return;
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

<svelte:head>
	<title>CreasyPhoto NEXT</title>
</svelte:head>

{#snippet categoryLink(slug: string, name: string)}
	<Button
		href={address({ category: slug })}
		variant="outline"
		size="lg"
		class="bg-transparent aria-[current]:bg-foreground aria-[current]:text-background"
		aria-current={slug === data.category ? 'true' : undefined}
		data-sveltekit-reset={false}
	>
		{name}
	</Button>
{/snippet}

<div class="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 sm:px-6">
	<SiteHeader user={data.user} />

	<main class="flex flex-1 flex-col gap-5 pt-2 pb-16">
		<h1 class="sr-only">{m.albums_title()}</h1>
		{#if !noAlbums}
			<div class="flex items-center gap-2">
				<form
					role="search"
					class="min-w-0 flex-1"
					action="/"
					onsubmit={(event) => {
						event.preventDefault();
						show();
					}}
				>
					{#if data.category}
						<input type="hidden" name="category" value={data.category} />
					{/if}
					{#if data.year}
						<input type="hidden" name="year" value={data.year} />
					{/if}
					{#if data.sort !== albumSorts[0]}
						<input type="hidden" name="sort" value={data.sort} />
					{/if}
					<InputGroup.Root class="h-11">
						<InputGroup.Addon><SearchIcon /></InputGroup.Addon>
						<InputGroup.Input
							bind:value={query}
							oninput={() => show({}, 250)}
							name="q"
							maxlength={100}
							autocomplete="off"
							enterkeyhint="search"
							class="text-base"
							placeholder={m.albums_search()}
							aria-label={m.albums_search()}
						/>
						{#if query}
							<InputGroup.Addon align="inline-end">
								<InputGroup.Button
									size="icon-xs"
									aria-label={m.albums_search_clear()}
									onclick={() => {
										query = '';
										show();
									}}
								>
									<XIcon />
								</InputGroup.Button>
							</InputGroup.Addon>
						{/if}
					</InputGroup.Root>
				</form>
				<!-- With only one year there is nothing to choose. -->
				{#if data.years.length > 1 || data.year}
					<AlbumYearMenu
						years={data.years}
						year={data.year}
						onselect={(year: number | undefined) => show({ year })}
					/>
				{/if}
				<AlbumSortMenu sort={data.sort} onselect={(sort: AlbumSort) => show({ sort })} />
			</div>

			<nav
				aria-label={m.albums_category()}
				class="-mx-4 flex shrink-0 [scrollbar-width:none] gap-2 overflow-x-auto px-4 py-1 sm:-mx-0.5 sm:px-0.5"
			>
				{@render categoryLink('', m.albums_all())}
				{#each data.categories as { slug, name, nameEn } (slug)}
					{@render categoryLink(slug, localized(name, nameEn))}
				{/each}
			</nav>
		{/if}

		<!-- Always here for screen readers. While empty, it takes no space. -->
		<div role="status" class={slow.current ? 'flex justify-center py-10' : 'absolute'}>
			{#if slow.current}
				<LoadingScene />
			{/if}
		</div>

		<!-- Hidden and not removed, so that the pictures do not load again if the list stays. -->
		<div class={['flex flex-col gap-5', slow.current && 'hidden']}>
			{#if data.albums.length}
				<div class="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
					{#each data.albums as album, index (album.slug)}
						<AlbumCard {album} first={index === 0} />
					{/each}
				</div>
			{:else if noAlbums}
				<Empty.Root class="flex-none rounded-2xl border">
					<Empty.Header>
						<Empty.Media variant="icon"><ImagesIcon /></Empty.Media>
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
						page={data.page}
						pages={data.pages}
						address={(page: number) => address({ page })}
					/>
				</div>
			{/if}
		</div>
	</main>

	<SiteFooter user={data.user} />
</div>
