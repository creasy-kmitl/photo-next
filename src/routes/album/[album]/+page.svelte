<script lang="ts">
	import { tick } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import ListChecksIcon from '@lucide/svelte/icons/list-checks';
	import ImagesIcon from '@lucide/svelte/icons/images';
	import { afterNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { AlbumPhotos, photosPerPage, type AlbumPhoto } from '#lib/album-photos.svelte.js';
	import { createApi } from '#lib/api.js';
	import crew from '#lib/assets/crew.svg';
	import AlbumAbout from '#lib/components/album/album-about.svelte';
	import PhotoGrid from '#lib/components/album/photo-grid.svelte';
	import PhotoViewer from '#lib/components/album/photo-viewer.svelte';
	import SelectionBar from '#lib/components/album/selection-bar.svelte';
	import SiteFooter from '#lib/components/site-footer.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { localized } from '#lib/localized.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { topBar } from '#lib/top-bar.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const album = $derived(data.album);
	const name = $derived(localized(album.name, album.nameEn));
	const number = new Intl.NumberFormat(getLocale() === 'th' ? 'th-TH' : 'en-GB');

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
		if (data.look !== '1') query.set('look', data.look);
		return `/album/${encodeURIComponent(album.slug)}${query.size ? `?${query}` : ''}`;
	}

	// ── Look 2 shows the start of every section. Each one is its own list. ──
	const parts = $derived(
		data.look === '2' && !data.section
			? album.sections.map((section) => ({
					...section,
					photos: undefined as AlbumPhotos | undefined,
					total: section.photos
				}))
			: []
	);
	const partPhotos = $state<Record<string, AlbumPhotos>>({});
	const loadPart = (slug: string) => () => {
		if (partPhotos[slug]) return;
		void createApi(location.origin)
			.v1.albums({ album: album.slug })
			.photos.get({ query: { section: slug, limit: photosPerPage } })
			.then(({ data: first }) => {
				if (first) partPhotos[slug] = new AlbumPhotos(album.slug, slug, first);
			});
	};

	// The address decides which photo is open. Before any press, that is the one the server found.
	const open = $derived(
		page.state.photo === undefined
			? data.opened && { index: data.opened.index, section: data.section }
			: page.state.photo
	);
	const openPhotos = $derived(
		open && open.section !== data.section ? partPhotos[open.section] : photos
	);
	let openedHere = false;

	const photoAddress = (section: string) => (photo: AlbumPhoto) =>
		address({ section, photo: photo.id });

	function openPhoto(section: string, list: AlbumPhotos, index: number) {
		openedHere = true;
		const photo = list.at(index)!;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
		void goto(address({ section, photo: photo.id }), {
			shallow: true,
			state: { photo: { index, section } }
		});
	}
	function follow(index: number) {
		const photo = openPhotos.at(index);
		if (!open || !photo) return;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
		void goto(address({ section: open.section, photo: photo.id }), {
			shallow: true,
			replace: true,
			state: { photo: { index, section: open.section } }
		});
	}
	async function close(index: number) {
		const list = openPhotos;
		if (openedHere) history.back();
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
		else await goto(address({}), { shallow: true, replace: true, state: { photo: null } });
		openedHere = false;
		if (list !== photos) return;
		// Back in the list, show where people are now.
		await list.needUpTo(index);
		await tick();
		const id = list.at(index)?.id;
		const tile = id && document.querySelector<HTMLElement>(`[data-photo="${CSS.escape(id)}"]`);
		if (!tile) return;
		const { top, bottom } = tile.getBoundingClientRect();
		if (top < 120 || bottom > innerHeight) tile.scrollIntoView({ block: 'center' });
		tile.focus({ preventScroll: true });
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

<svelte:head>
	<title>{name} · CreasyPhoto NEXT</title>
</svelte:head>

{#snippet sectionLink(slug: string, text: string)}
	<Button
		href={address({ section: slug })}
		variant="outline"
		class="bg-transparent aria-[current]:bg-foreground aria-[current]:text-background"
		aria-current={slug === data.section ? 'true' : undefined}
		data-sveltekit-reset={false}
	>
		{text}
	</Button>
{/snippet}

{#snippet selectButton()}
	<Button
		variant="outline"
		class={['bg-transparent', selection && 'invisible']}
		onclick={() => (selection = new SvelteSet())}
	>
		<ListChecksIcon data-icon="inline-start" />
		{m.photos_select()}
	</Button>
{/snippet}

<!-- Stays below the bar and moves along with it, like the categories on the home page. -->
{#snippet sectionRow()}
	<div
		data-top-bar
		class={[
			'sticky top-15 z-30 -mb-3 flex items-center gap-3 pb-3 transition-[translate] duration-200 ease-out full-width-background motion-reduce:transition-none',
			topBar.scrolled && 'full-width-line',
			topBar.away && '-translate-y-27 motion-reduce:translate-y-0'
		]}
	>
		<nav
			aria-label={m.album_sections()}
			class="-my-1 -ml-4 flex min-w-0 flex-1 [scrollbar-width:none] gap-2 overflow-x-auto py-1 pl-4 sm:-ml-0.5 sm:pl-0.5"
		>
			{#if album.sections.length}
				{@render sectionLink('', m.albums_all())}
				{#each album.sections as section (section.slug)}
					{@render sectionLink(section.slug, localized(section.name, section.nameEn))}
				{/each}
			{/if}
		</nav>
		{@render selectButton()}
	</div>
{/snippet}

{#snippet grid(layout: 'rows' | 'squares' | 'columns')}
	<PhotoGrid
		{photos}
		{layout}
		{selection}
		href={photoAddress(data.section)}
		onopen={(index: number) => openPhoto(data.section, photos, index)}
	/>
{/snippet}

<div class="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 sm:px-6">
	<SiteHeader user={data.user} row={album.photos > 0 && data.look !== '3'} />

	<main class="flex flex-1 flex-col gap-6 pt-3 pb-16">
		{#if !album.photos}
			<AlbumAbout {album} />
			<Empty.Root class="flex-none rounded-2xl border">
				<Empty.Header>
					<Empty.Media><img src={crew} alt="" class="h-44 w-auto" /></Empty.Media>
					<Empty.Title>{m.album_empty()}</Empty.Title>
					<Empty.Description>{m.album_empty_hint()}</Empty.Description>
				</Empty.Header>
			</Empty.Root>
		{:else if data.look === '2'}
			<div class="flex flex-col gap-5">
				{#if album.coverUrl}
					<img
						src={album.coverUrl}
						alt=""
						fetchpriority="high"
						class="aspect-3/2 w-full rounded-2xl bg-muted object-cover sm:aspect-3/1"
					/>
				{/if}
				<AlbumAbout {album} />
			</div>
			{@render sectionRow()}
			{#each parts as part (part.slug)}
				{const list = $derived(partPhotos[part.slug])}
				<section class="flex flex-col gap-3" {@attach loadPart(part.slug)}>
					<div class="flex items-center justify-between gap-3">
						<h2 class="text-xl font-semibold">
							{localized(part.name, part.nameEn)}
							<span class="ml-1 text-sm font-normal text-muted-foreground">
								{number.format(part.total)}
							</span>
						</h2>
						<Button href={address({ section: part.slug })} variant="outline">
							<ImagesIcon data-icon="inline-start" />
							{m.album_see_all()}
						</Button>
					</div>
					<div class="min-h-40">
						{#if list}
							<PhotoGrid
								photos={list}
								layout="squares"
								limit={12}
								{selection}
								href={photoAddress(part.slug)}
								onopen={(index: number) => openPhoto(part.slug, list, index)}
							/>
						{/if}
					</div>
				</section>
			{/each}
			<section class="flex flex-col gap-3" bind:this={results}>
				{#if parts.length}
					<h2 class="text-xl font-semibold">
						{m.album_every_photo()}
						<span class="ml-1 text-sm font-normal text-muted-foreground">
							{number.format(album.photos)}
						</span>
					</h2>
				{/if}
				{@render grid('squares')}
			</section>
		{:else if data.look === '3'}
			<div
				class="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-10"
			>
				<div class="flex flex-col gap-6 lg:sticky lg:top-18">
					<AlbumAbout {album} stacked />
					{#if album.sections.length}
						<nav
							aria-label={m.album_sections()}
							class="-mx-4 flex [scrollbar-width:none] gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0"
						>
							{#each [{ slug: '', name: m.albums_all(), nameEn: null, photos: album.photos }, ...album.sections] as section (section.slug)}
								<Button
									href={address({ section: section.slug })}
									variant="ghost"
									class="justify-between gap-3 aria-[current]:bg-muted"
									aria-current={section.slug === data.section ? 'true' : undefined}
									data-sveltekit-reset={false}
								>
									{localized(section.name, section.nameEn)}
									<span class="font-normal text-muted-foreground tabular-nums">
										{number.format(section.photos)}
									</span>
								</Button>
							{/each}
						</nav>
					{/if}
					<div class="grid">{@render selectButton()}</div>
				</div>
				<div class="min-w-0" bind:this={results}>{@render grid('columns')}</div>
			</div>
		{:else}
			<AlbumAbout {album} />
			{@render sectionRow()}
			<div bind:this={results}>{@render grid('rows')}</div>
		{/if}
	</main>

	<SiteFooter user={data.user} />
</div>

{#if open && openPhotos}
	<PhotoViewer
		photos={openPhotos}
		start={open.index}
		href={photoAddress(open.section)}
		onshow={follow}
		onclose={close}
	/>
{/if}
{#if selection}
	<SelectionBar {selection} onclose={() => (selection = undefined)} />
{/if}

<!-- Only while the three looks are compared. -->
{#if !selection}
	<nav
		aria-label="Looks"
		class="fixed bottom-3 left-1/2 z-40 flex -translate-x-1/2 gap-1 rounded-4xl border bg-popover p-1 shadow-lg"
	>
		{#each ['1', '2', '3'] as look (look)}
			<Button
				href="/album/{album.slug}?look={look}"
				variant={look === data.look ? 'default' : 'ghost'}
				size="sm"
				aria-current={look === data.look ? 'true' : undefined}
			>
				แบบ {look}
			</Button>
		{/each}
	</nav>
{/if}
