<script lang="ts">
	import { tick, untrack, type Snippet } from 'svelte';
	import DownloadIcon from '@lucide/svelte/icons/download';
	import HeartIcon from '@lucide/svelte/icons/heart';
	import HeartOffIcon from '@lucide/svelte/icons/heart-off';
	import ListChecksIcon from '@lucide/svelte/icons/list-checks';
	import LogInIcon from '@lucide/svelte/icons/log-in';
	import MaximizeIcon from '@lucide/svelte/icons/maximize';
	import PencilIcon from '@lucide/svelte/icons/pencil';
	import PlayIcon from '@lucide/svelte/icons/play';
	import ShareIcon from '@lucide/svelte/icons/share-2';
	import XIcon from '@lucide/svelte/icons/x';
	import { afterNavigate, goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { AlbumPhotos, type AlbumPhoto } from '#lib/album-photos.svelte.js';
	import { arrivals, forgetArrivals } from '#lib/arriving.svelte.js';
	import keepsake from '#lib/assets/keepsake.svg';
	import keepsakeStill from '#lib/assets/keepsake-still.svg';
	import shooting from '#lib/assets/shooting.svg';
	import shootingStill from '#lib/assets/shooting-still.svg';
	import AlbumAbout from '#lib/components/album/album-about.svelte';
	import BackToTop from '#lib/components/album/back-to-top.svelte';
	import DownloadButton from '#lib/components/album/download-button.svelte';
	import LayoutMenu from '#lib/components/album/layout-menu.svelte';
	import LoginDialog from '#lib/components/album/login-dialog.svelte';
	import PhotoGrid from '#lib/components/album/photo-grid.svelte';
	import PhotoSkeletons from '#lib/components/album/photo-skeletons.svelte';
	import PhotosMenu from '#lib/components/album/photos-menu.svelte';
	import PhotoViewer from '#lib/components/album/photo-viewer.svelte';
	import ShareButton from '#lib/components/album/share-button.svelte';
	import Slideshow from '#lib/components/album/slideshow.svelte';
	import MovingPicture from '#lib/components/moving-picture.svelte';
	import PageHead from '#lib/components/page-head.svelte';
	import PhotoSortMenu from '#lib/components/photo-sort-menu.svelte';
	import SiteFooter from '#lib/components/site-footer.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as ContextMenu from '#lib/components/ui/context-menu/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { downloadPhotos } from '#lib/download-photos.js';
	import { Favorites } from '#lib/favorites.svelte.js';
	import { cardHeight, cardWidth } from '#lib/link-card.js';
	import { localized } from '#lib/localized.js';
	import { loginPath } from '#lib/login-path.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { photoLayoutCookie, type PhotoLayout } from '#lib/photo-layout.js';
	import { PhotoSelection } from '#lib/photo-selection.js';
	import { keepPhotoSort, type PhotoSort } from '#lib/photo-sort.js';
	import { share } from '#lib/share.js';
	import { atOnce, longWait } from '#lib/slow-navigation.svelte.js';
	import { topBar } from '#lib/top-bar.svelte.js';
	import type { Me } from '#lib/me.js';
	import type { PageData } from '../../../routes/album/[album]/$types';

	/** What people chose: the address, and the order that this device remembers. */
	type Choice = PageData['asked'];
	type Props = {
		data: NonNullable<PageData['content']['here']>;
		user: Me | null;
		savedLayout: PhotoLayout;
		/** Another section or order of this album, whose photos are on their way. */
		next?: Choice;
		/** People are doing something that is about these photos in this order. */
		busy?: boolean;
	};
	let { data, user, savedLayout, next, busy = $bindable(false) }: Props = $props();

	const album = $derived(data.album);
	const name = $derived(localized(album.name, album.nameEn));
	const locale = getLocale() === 'th' ? 'th-TH' : 'en-GB';
	const number = new Intl.NumberFormat(locale);
	const date = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' });
	/** For search engines and for links in other apps. */
	const description = $derived(
		[
			...(album.date ? [date.format(new Date(album.date))] : []),
			m.album_photos({ count: album.photos, text: number.format(album.photos) }),
			localized(album.description, album.descriptionEn)
		]
			.filter(Boolean)
			.join(' · ')
	);

	const photos = $derived(
		new AlbumPhotos(
			album.slug,
			{
				sort: data.sort,
				...(data.favorites ? { favorites: true } : { section: data.section || undefined })
			},
			data.first,
			...(data.opened ? [data.opened.page] : [])
		)
	);

	type Place = { section?: string; favorites?: boolean; photo?: string };
	function address({ section = data.section, favorites = data.favorites, photo = '' }: Place) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- only used to write the address
		const query = new URLSearchParams();
		if (favorites) query.set('favorites', '1');
		else if (section) query.set('section', section);
		if (photo) query.set('photo', photo);
		return `/album/${encodeURIComponent(album.slug)}${query.size ? `?${query}` : ''}`;
	}
	const photoAddress = (photo: AlbumPhoto) => address({ photo: photo.id });
	/** To send to others, who have other favorites. */
	const shareAddress = (photo: AlbumPhoto) => address({ photo: photo.id, favorites: false });

	const favorites = $derived(new Favorites(album.favorites));
	let message = $state.raw<{ text: string; failed: boolean }>();
	let messageTimer: ReturnType<typeof setTimeout> | undefined;
	function say(text: string, failed = true) {
		clearTimeout(messageTimer);
		message = { text, failed };
		messageTimer = setTimeout(() => (message = undefined), failed ? 5000 : 2500);
	}
	let askingToLogIn = $state(false);
	let loginReturn = $state('');
	/** Returns whether it was saved. */
	async function changeFavorites(returnTo: string, change: () => Promise<number | undefined>) {
		const askToLogIn = () => {
			loginReturn = returnTo;
			askingToLogIn = true;
			return false;
		};
		if (!user) return askToLogIn();
		message = undefined;
		// Pages are counted from the start, so the rest has to be here before one drops out.
		if (data.favorites) await photos.needUpTo(photos.total - 1);
		const before = data.album;
		const status = await change();
		forgetArrivals(`/album/${album.slug}?`);
		if (status === 401) return askToLogIn();
		if (status !== undefined) {
			say(status === 403 ? m.account_suspended() : m.photo_favorite_failed());
		}
		// Another section was opened meanwhile, perhaps before this was saved.
		else if (data.album !== before) await invalidate(arrivals);
		return status === undefined;
	}
	const toggleFavorite = (photo: AlbumPhoto) =>
		void changeFavorites(photoAddress(photo), () => favorites.toggle(photo));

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
		const tile = grid?.focus(index);
		if (!tile) return;
		const { top, bottom } = tile.getBoundingClientRect();
		if (top < 128 || bottom > innerHeight) tile.scrollIntoView({ block: 'center' });
	}

	// The choice is of places, and another order or section has other photos there.
	let before = untrack(() => photos);
	$effect.pre(() => {
		if (photos === before) return;
		before = photos;
		selection = undefined;
	});

	let slideshowButton = $state<HTMLElement | null>(null);
	function openSlideshow() {
		// An entry of its own, so that the back button closes it.
		const state = { photo: null, slideshow: true };
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
		void goto(address({}), { shallow: true, state });
	}
	const slideshowClosed = () => {
		return () => void tick().then(() => slideshowButton?.focus({ preventScroll: true }));
	};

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
	// From where it touches the bar, 12px before it stops there. The line then moves from the bar to it.
	const rowAtTop = $derived(rowPlace < (topBar.away ? 1 : 60));

	/** What people chose last. Its button changes at once, before its photos are here. */
	const chosen = $derived(next ?? data);
	let wentBack = $state(false);
	const waiting = longWait(() => next !== undefined, atOnce);
	const expected = $derived(
		chosen.favorites
			? user
				? favorites.count
				: 0
			: chosen.section
				? (album.sections.find(({ slug }) => slug === chosen.section)?.photos ?? 0)
				: album.photos
	);
	// Without photos to expect, such as favorites before logging in, what is here fades instead.
	// So it does on the way back: the empty places are shorter, and people would lose their place.
	const placesShown = $derived(waiting.current && expected > 0 && !wentBack);
	$effect(() => {
		if (!waiting.current) return;
		showCurrentChoice();
		// The empty places start at the first photo, for people who are further down.
		if (placesShown) untrack(toFirstPhoto);
	});

	let layout = $derived(savedLayout);
	async function changeLayout(next: PhotoLayout) {
		// For a year. The server reads it for the next page.
		document.cookie = `${photoLayoutCookie}=${next}; path=/; max-age=31536000; samesite=lax`;
		// Further down the page, the first photo in full view stays where it is.
		const from = rowAtTop ? 116 : Infinity;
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

	async function changeSort(sort: PhotoSort) {
		keepPhotoSort(sort);
		wentBack = false;
		await invalidate(arrivals);
		await tick();
		toFirstPhoto();
	}

	let grid = $state<{
		placeOf: (element: Element | null) => number | undefined;
		focus: (place: number) => HTMLElement | undefined;
	}>();
	let selection = $state.raw<PhotoSelection>();
	$effect.pre(() => {
		busy = Boolean(
			selection ||
			open ||
			page.state.slideshow ||
			// Only the first photos would come again, and the page would become shorter.
			photos.shown.length > data.first.photos.length
		);
	});
	let startButton = $state<HTMLElement | null>(null);
	/** Takes the place of `startButton` on phones. */
	let menuButton = $state<HTMLElement | null>(null);
	let stopButton = $state<HTMLElement | null>(null);
	/** Moves the focus along when what had it is gone: to the same photo, or to the button that undoes this. */
	async function keepFocus() {
		const before = document.activeElement;
		const place = grid?.placeOf(before);
		await tick();
		if (before?.isConnected) return;
		if (place !== undefined) grid?.focus(place);
		else {
			const start = startButton?.checkVisibility() ? startButton : menuButton;
			(selection ? stopButton : start)?.focus({ preventScroll: true });
		}
	}
	function startChoosing() {
		void keepFocus();
		return (selection = new PhotoSelection());
	}
	function stopChoosing() {
		void keepFocus();
		selection = undefined;
	}

	// What a right click offers. `places` are the chosen photos, or one that is not chosen.
	let downloadButton = $state<{ download: () => Promise<void> }>();
	const areChosen = (places: number[]) => places.every((place) => selection?.has(place));
	const areFavorites = (places: number[]) =>
		places.every((place) => {
			const photo = photos.at(place);
			return photo && favorites.has(photo);
		});
	function download(places: number[]) {
		if (areChosen(places)) void downloadButton?.download();
		else downloadPhotos(album.slug, [photos.at(places[0])!.id]);
	}
	async function setFavorites(places: number[], wanted: boolean) {
		const chosen = areChosen(places);
		// Another list may load while this is being saved.
		const list = photos;
		const saved = await changeFavorites(address({}), async () => {
			if (!(await list.ids(places))) return 0;
			return favorites.set(
				places.map((place) => list.at(place)!),
				wanted
			);
		});
		if (saved && chosen) stopChoosing();
	}
	async function shareOne(place: number) {
		if (await share(name, shareAddress(photos.at(place)!))) say(m.photo_link_copied(), false);
	}

	let results = $state<HTMLElement>();
	let choices: HTMLElement | undefined;
	/** On phones the row is wider than the screen. Not scrollIntoView(), which can move the page. */
	function showCurrentChoice() {
		const current = choices?.querySelector('[aria-current]')?.getBoundingClientRect();
		if (!choices || !current) return;
		const { left, right } = choices.getBoundingClientRect();
		if (current.right > right) choices.scrollLeft += current.right - right;
		else if (current.left < left + 16) choices.scrollLeft += current.left - left - 16;
	}
	const watchChoices = (element: HTMLElement) => {
		choices = element;
		showCurrentChoice();
		return () => (choices = undefined);
	};
	/** Right below the bar, for people who are further down. */
	function toFirstPhoto() {
		if (!results) return;
		const top = results.getBoundingClientRect().top - 128;
		if (top < 0) scrollBy({ top, behavior: 'instant' });
	}
	afterNavigate(({ shallow, type, from, to }) => {
		if (shallow) return;
		wentBack = type === 'popstate';
		showCurrentChoice();
		selection = undefined;
		// Another section starts at its first photo.
		if (type === 'link' && from?.route.id === to?.route.id) toFirstPhoto();
	});
</script>

<svelte:window onscroll={lookAtRow} onresize={lookAtRow} />

<PageHead
	title={name}
	{description}
	path={address({ section: '', favorites: false })}
	sharedPath={data.shared
		? address({ section: '', favorites: false, photo: data.shared.id })
		: undefined}
	picture={data.shared?.picture ?? {
		url: `/album/${encodeURIComponent(album.slug)}/card.jpg?v=${data.cardVersion}`,
		width: cardWidth,
		height: cardHeight
	}}
	listed={album.listed}
	hidden={album.hidden}
/>

<!-- `pictureOnly` hides the text on phones, for a picture that everyone knows. -->
{#snippet choice(
	href: string,
	current: boolean,
	text: string,
	photos?: number,
	picture?: Snippet,
	pictureOnly?: boolean
)}
	<Button
		{href}
		variant="outline"
		class={[
			'h-11 rounded-album bg-transparent aria-[current]:bg-foreground aria-[current]:text-background',
			picture && 'pl-1',
			pictureOnly && 'max-sm:pr-1'
		]}
		aria-current={current ? 'true' : undefined}
		data-sveltekit-reset={false}
	>
		{@render picture?.()}
		<span class={['flex flex-col items-start pt-0.5', pictureOnly && 'max-sm:sr-only']}>
			<!-- Phones have room for more than one section this way. -->
			<span class="leading-4.5 max-sm:max-w-28 max-sm:truncate">{text}</span>
			{#if photos !== undefined}
				<span class="text-xs leading-4 font-normal opacity-70">
					{m.album_photos({ count: photos, text: number.format(photos) })}
				</span>
			{/if}
		</span>
	</Button>
{/snippet}

<!-- With the border, the picture is 5px from the edge of the button. Its corner follows the button's. -->
{#snippet sectionLink(slug: string, text: string, photos: number, url: string | null | undefined)}
	{#snippet picture()}
		<img
			src={url}
			alt=""
			class="size-8.5 rounded-[calc(var(--album-corner)-5px)] bg-muted object-cover"
		/>
	{/snippet}
	{@render choice(
		address({ section: slug, favorites: false }),
		!chosen.favorites && slug === chosen.section,
		text,
		photos,
		url ? picture : undefined
	)}
{/snippet}

{#snippet heart()}
	<span
		class="flex size-8.5 items-center justify-center rounded-[calc(var(--album-corner)-5px)] bg-muted text-foreground max-sm:bg-transparent max-sm:text-current"
	>
		<HeartIcon class="size-4.5" />
	</span>
{/snippet}

{#snippet photoMenu(places: number[])}
	{const several = $derived(places.length !== 1)}
	{const liked = $derived(areFavorites(places))}
	<ContextMenu.Label>
		{m.album_photos({ count: places.length, text: number.format(places.length) })}
	</ContextMenu.Label>
	<ContextMenu.Item disabled={several} onSelect={() => openPhoto(places[0])}>
		<MaximizeIcon />
		{m.shortcut_open()}
		<ContextMenu.Shortcut>Enter</ContextMenu.Shortcut>
	</ContextMenu.Item>
	<ContextMenu.Item onSelect={() => download(places)}>
		<DownloadIcon />
		{m.photo_download()}
	</ContextMenu.Item>
	<ContextMenu.Item onSelect={() => void setFavorites(places, !liked)}>
		{#if liked}<HeartOffIcon />{:else}<HeartIcon />{/if}
		{liked ? m.photo_unfavorite() : m.photo_favorite()}
	</ContextMenu.Item>
	<ContextMenu.Item disabled={several} onSelect={() => void shareOne(places[0])}>
		<ShareIcon />
		{m.photo_share()}
	</ContextMenu.Item>
	<ContextMenu.Separator />
	<ContextMenu.Item onSelect={stopChoosing}>
		<XIcon />
		{m.photos_select_stop()}
		<ContextMenu.Shortcut>Esc</ContextMenu.Shortcut>
	</ContextMenu.Item>
{/snippet}

<!-- Without scroll anchoring: changeLayout() already keeps the place. -->
<div class="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 [overflow-anchor:none] sm:px-6">
	<SiteHeader {user} row={rowAtTop} />

	<main class="flex flex-1 flex-col gap-6 pt-3 pb-16">
		<AlbumAbout {album}>
			{#snippet buttons()}
				<!-- The same width. Alone, the share button keeps its own. -->
				<div class="grid shrink-0 auto-cols-fr grid-flow-col gap-3 self-start">
					{#if user && user.role !== 'user'}
						<Button
							href={resolve('/studio/albums/[[album]]', { album: album.id })}
							variant="outline"
							class="bg-transparent"
						>
							<PencilIcon data-icon="inline-start" />
							<!-- Phones have no room for all of it. -->
							<span class="sm:hidden" aria-hidden="true">{m.edit()}</span>
							<span class="max-sm:sr-only">{m.studio_edit()}</span>
						</Button>
					{/if}
					{#if album.photos}
						<Button
							bind:ref={slideshowButton}
							variant="outline"
							class="bg-transparent"
							disabled={!photos.total || waiting.current}
							onclick={openSlideshow}
						>
							<PlayIcon data-icon="inline-start" />
							{m.slideshow()}
						</Button>
					{/if}
					<ShareButton
						title={name}
						href={address({ section: '', favorites: false })}
						variant="outline"
						class="w-full bg-transparent"
					/>
				</div>
			{/snippet}
		</AlbumAbout>
		{#if album.photos}
			<div class="-my-3 h-0" {@attach watchRow}></div>
			<!-- The 12px above it are below the bar, so that nothing shows between the two on the move. -->
			<div
				data-top-bar
				class={[
					'sticky z-30 -my-3 flex items-center gap-2 py-3 transition-[top] duration-200 ease-out full-width-background motion-reduce:transition-none sm:gap-3',
					rowAtTop && 'full-width-line',
					topBar.away ? 'top-0 motion-reduce:top-12' : 'top-12'
				]}
			>
				{#if selection}
					<!-- In place of the sections, because another section would drop the chosen photos. -->
					<div class="flex min-w-0 flex-1">
						<Button
							bind:ref={stopButton}
							class="h-11 rounded-album bg-foreground text-background tabular-nums hover:bg-foreground/85"
							title={m.photos_select_stop()}
							onclick={stopChoosing}
						>
							<XIcon data-icon="inline-start" />
							{m.photos_selecting({ count: number.format(selection.size) })}
						</Button>
					</div>
				{:else}
					<nav
						{@attach watchChoices}
						aria-label={m.album_sections()}
						data-sveltekit-preload-data="tap"
						class="-my-1 -ml-4 flex min-w-0 flex-1 [scrollbar-width:none] gap-2 overflow-x-auto py-1 pl-4 sm:-ml-0.5 sm:pl-0.5"
					>
						{@render sectionLink(
							'',
							m.albums_all(),
							album.photos,
							album.coverUrl ?? album.sections[0]?.thumbUrl
						)}
						{@render choice(
							address({ favorites: true }),
							chosen.favorites,
							m.photos_favorites(),
							user ? favorites.count : undefined,
							heart,
							true
						)}
						{#each album.sections as section (section.slug)}
							{@render sectionLink(
								section.slug,
								localized(section.name, section.nameEn),
								section.photos,
								section.thumbUrl
							)}
						{/each}
					</nav>
				{/if}
				<!-- On phones one menu holds all of it, so that the sections have room. -->
				<PhotoSortMenu
					sort={chosen.sort}
					onselect={(sort: PhotoSort) => void changeSort(sort)}
					disabled={!photos.total}
					class="h-11 rounded-album max-sm:hidden"
				/>
				<LayoutMenu
					{layout}
					onselect={changeLayout}
					disabled={!photos.total}
					class="max-sm:hidden"
				/>
				<PhotosMenu
					bind:ref={menuButton}
					sort={chosen.sort}
					onsort={(sort: PhotoSort) => void changeSort(sort)}
					{layout}
					onlayout={changeLayout}
					onchoose={selection ? undefined : startChoosing}
					waiting={waiting.current}
					disabled={!photos.total}
					class="sm:hidden"
				/>
				{#if selection}
					<DownloadButton
						bind:this={downloadButton}
						album={album.slug}
						{photos}
						{selection}
						ondone={stopChoosing}
						onfail={() => say(m.photos_failed())}
					/>
				{:else}
					<Button
						bind:ref={startButton}
						variant="outline"
						class="h-11 rounded-album bg-transparent max-sm:hidden"
						disabled={!photos.total || waiting.current}
						onclick={startChoosing}
					>
						<ListChecksIcon data-icon="inline-start" />
						{m.photos_select()}
					</Button>
				{/if}
			</div>
			<div bind:this={results}>
				<!-- Always here, because screen readers only announce what changes inside it. -->
				<p class="sr-only" role="status">{waiting.current ? m.loading() : ''}</p>
				{#if placesShown}
					<PhotoSkeletons count={expected} {layout} />
				{/if}
				<!-- Hidden and not removed, so that the photos do not load again if they stay. -->
				<div
					class={[
						'transition-opacity duration-200',
						placesShown ? 'hidden' : waiting.current && 'opacity-40'
					]}
				>
					{#if photos.total}
						<PhotoGrid
							bind:this={grid}
							{photos}
							waiting={next !== undefined}
							{layout}
							{selection}
							onstart={startChoosing}
							onstop={stopChoosing}
							{favorites}
							showHearts={data.favorites}
							href={photoAddress}
							onopen={openPhoto}
							onfavorite={toggleFavorite}
							menu={photoMenu}
						/>
					{:else if data.favorites}
						<Empty.Root class="flex-none rounded-2xl border">
							<Empty.Header>
								<Empty.Media>
									<MovingPicture
										picture={{ moving: keepsake, still: keepsakeStill }}
										class="h-44 w-auto"
									/>
								</Empty.Media>
								{#if data.locked}
									<Empty.Title>{m.favorites_login()}</Empty.Title>
									<Empty.Description>{m.favorites_login_hint()}</Empty.Description>
								{:else}
									<Empty.Title>{m.favorites_empty()}</Empty.Title>
									<Empty.Description>{m.favorites_empty_hint()}</Empty.Description>
								{/if}
							</Empty.Header>
							{#if data.locked}
								<Empty.Content>
									<Button href={loginPath(address({}))}>
										<LogInIcon data-icon="inline-start" />
										{m.login_title()}
									</Button>
								</Empty.Content>
							{/if}
						</Empty.Root>
					{/if}
				</div>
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

	<SiteFooter {user} />
</div>

<BackToTop />

{#if open}
	<PhotoViewer
		{photos}
		{favorites}
		start={open.index}
		album={name}
		href={shareAddress}
		onfavorite={toggleFavorite}
		onshow={follow}
		onclose={close}
	/>
{/if}
{#if page.state.slideshow}
	<div class="contents" {@attach slideshowClosed}>
		<Slideshow
			{photos}
			{album}
			href={address({ section: '', favorites: false })}
			onclose={() => history.back()}
		/>
	</div>
{/if}
<!-- Only while it is open, so that it comes after the photo in full screen and lies above it. -->
{#if askingToLogIn}
	<LoginDialog bind:open={askingToLogIn} returnTo={loginReturn} />
{/if}
{#if message}
	<!-- Above the photo in full screen too. -->
	<p
		role={message.failed ? 'alert' : 'status'}
		class={[
			'fixed inset-x-3 top-16 z-60 mx-auto w-fit rounded-md px-4 py-2 text-sm shadow-lg',
			message.failed ? 'bg-destructive text-white' : 'bg-foreground text-background'
		]}
	>
		{message.text}
	</p>
{/if}
