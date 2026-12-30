<script lang="ts">
	import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
	import ImageUpIcon from '@lucide/svelte/icons/image-up';
	import ImagesIcon from '@lucide/svelte/icons/images';
	import LogInIcon from '@lucide/svelte/icons/log-in';
	import { onMount, tick, untrack } from 'svelte';
	import { goto, invalidate, invalidateAll } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import { createApi } from '#lib/api.js';
	import building from '#lib/assets/building.svg';
	import buildingStill from '#lib/assets/building-still.svg';
	import MovingPicture from '#lib/components/moving-picture.svelte';
	import AlbumsFull from '#lib/components/studio/albums-full.svelte';
	import { AlbumDraft } from '#lib/components/studio/album-draft.svelte.js';
	import AlbumDetails from '#lib/components/studio/album-details.svelte';
	import AlbumList from '#lib/components/studio/album-list.svelte';
	import { Dragging } from '#lib/components/studio/dragging.svelte.js';
	import Helpers from '#lib/components/studio/helpers.svelte';
	import NewAlbum from '#lib/components/studio/new-album.svelte';
	import PhotoBench from '#lib/components/studio/photo-bench.svelte';
	import SaveBar from '#lib/components/studio/save-bar.svelte';
	import TileSkeletons from '#lib/components/studio/tile-skeletons.svelte';
	import UploadButton from '#lib/components/studio/upload-button.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as Resizable from '#lib/components/ui/resizable/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { localized } from '#lib/localized.js';
	import { loginPath } from '#lib/login-path.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { StorageChoice } from '#lib/server/storage/connection.js';
	import { atOnce, longWait } from '#lib/slow-navigation.svelte.js';
	import { narrowest, writePanels } from '#lib/studio-panels.js';
	import { faceWork } from '#lib/face-work.svelte.js';
	import { uploads } from '#lib/uploads.svelte.js';
	import { pageTitle } from '#lib/site-name.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const album = $derived(data.album);
	const albumId = $derived(album?.id);
	/** What people changed and did not save, for the open album. Stays when the album loads again. */
	const draft = $derived.by(() => {
		if (!albumId) return;
		return untrack(() => {
			// While this one goes away, the page has the next album already.
			let mine = album!;
			return new AlbumDraft(
				() => (album?.id === mine.id ? (mine = album) : mine),
				() => Promise.all([refresh(), bench?.reload()])
			);
		});
	});
	const albumName = $derived(album && localized(album.name, album.nameEn));
	const asked = $derived(data.photos);
	const section = $derived(asked?.filter.section);

	/** Another album or section that is on its way. It is chosen at once, before its photos are here. */
	const next = $derived.by(() => {
		const { to } = navigating;
		if (to?.route.id !== page.route.id) return;
		const { searchParams } = to.url;
		return {
			album: to.params?.album,
			section: searchParams.get('section') ?? undefined,
			unsorted: searchParams.has('unsorted') || undefined
		};
	});
	const waiting = longWait(() => next !== undefined, atOnce);
	const coming = $derived(waiting.current ? next : undefined);
	const otherAlbum = $derived(coming !== undefined && coming.album !== page.params.album);
	/** Whether an album is open, or a new one is being made. On phones it then has the whole page. */
	const deep = $derived(otherAlbum ? Boolean(coming?.album) : Boolean(album || data.choices));
	const otherPhotos = $derived(
		coming &&
			!otherAlbum &&
			(coming.section !== section || Boolean(coming.unsorted) !== Boolean(asked?.filter.unsorted))
			? { section: coming.section, unsorted: coming.unsorted }
			: undefined
	);

	type Place = {
		album?: string;
		query?: string;
		page?: number;
		section?: string;
		unsorted?: boolean;
	};
	function address({ album, query = data.query, page = data.page, section, unsorted }: Place) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- only used to write the address
		const search = new URLSearchParams();
		if (query) search.set('q', query);
		if (page > 1) search.set('page', String(page));
		if (section) search.set('section', section);
		if (unsorted) search.set('unsorted', '1');
		return `/studio/albums${album ? `/${album}` : ''}${search.size ? `?${search}` : ''}`;
	}

	/** Below 1024px there is room for the photos or the details, not both. */
	let side = $state('photos');
	let details = $state<{ typeName: () => void; correct: (field: 'name' | 'slug') => void }>();
	let bench = $state<{ dropOn: (section: string) => void; reload: () => Promise<void> }>();
	let saveBar = $state<{ whenSaved: (go: () => void) => void }>();
	async function correct(field: 'name' | 'slug') {
		side = 'details';
		await tick();
		details?.correct(field);
	}

	// From 1024px on, people can drag the borders between the panels.
	let panels = $state(untrack(() => data.panels));
	let width = $state(0);
	let workspaceWidth = $state(0);
	// Of the window, like `lg:`, because the menu of the studio takes some of the page.
	let windowWidth = $state(0);
	const wide = $derived(windowWidth >= 1024);
	/** The package wants percentages. */
	const share = (size: number, of: number) => (wide && of ? (size / of) * 100 : undefined);
	let outer: number[] = [];
	let inner: number[] = [];
	function keepPanels() {
		panels = {
			list: outer.length ? (outer[0] / 100) * width : panels.list,
			details: inner.length ? (inner[1] / 100) * workspaceWidth : panels.details
		};
		document.cookie = writePanels(panels);
	}

	let message = $state.raw<{ text: string; failed: boolean }>();
	let messageTimer: ReturnType<typeof setTimeout> | undefined;
	function say(text: string, failed = false) {
		clearTimeout(messageTimer);
		message = { text, failed };
		messageTimer = setTimeout(() => (message = undefined), failed ? 5000 : 2500);
	}

	const refresh = () => Promise.all([invalidate('studio:album'), invalidate('studio:albums')]);
	// The numbers follow the uploads, but not after every single photo.
	let refreshTimer: ReturnType<typeof setTimeout> | undefined;
	onMount(() => {
		const stop = uploads.listen(() => {
			refreshTimer ??= setTimeout(() => {
				refreshTimer = undefined;
				void refresh();
			}, 1500);
		});
		return () => {
			stop();
			clearTimeout(refreshTimer);
		};
	});

	// As it is saved. Only a browser has the models that find the faces.
	const searchable = $derived(Boolean(album?.faceSearch));
	$effect(() => {
		const [id, on] = [albumId, searchable];
		untrack(() => id && (on ? faceWork.start(id) : faceWork.forget(id)));
	});

	let creating = $state(false);
	async function create(storage: StorageChoice) {
		creating = true;
		const { data: made, error } = await createApi(location.origin)
			.v1.albums.post({ name: m.studio_new_album(), storage })
			.catch((error: unknown) => ({ data: null, error }));
		if (made) {
			// The new album is the first one of all.
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
			await goto(address({ album: made.id, query: '', page: 1 }), {
				invalidate: ['studio:albums']
			});
			side = 'details';
			await tick();
			details?.typeName();
		} else {
			const code = (error as { value?: { code?: string } } | null)?.value?.code;
			if (code === 'storage-needed') say(m.studio_storage_needed(), true);
			else say(m.studio_create_failed(), true);
			// It may have been disconnected in the meantime.
			await invalidateAll();
		}
		creating = false;
	}
	/** The album is only made once its storage is chosen, because that never changes afterwards. */
	// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
	const choose = () => void goto(address({ album: 'new' }));
	async function gone() {
		draft?.reset();
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
		await goto(address({}), { invalidate: ['studio:albums'] });
	}

	const nameOf = (id: string) => {
		const found = data.list?.albums.find((album) => album.id === id);
		return found ? localized(found.name, found.nameEn) : '';
	};
	const sectionName = (slug?: string) => {
		const found = draft?.album.sections.find((section) => section.slug === slug);
		return found && localized(found.name, found.nameEn);
	};
	const dragging = new Dragging({
		anywhere: () => album?.storage === 'active',
		onfiles: (files, place) => {
			// Another album that is on its way is already the one on the page.
			const other = place?.kind === 'album' ? place.id : otherAlbum ? coming?.album : undefined;
			if (other) void uploads.add({ album: { id: other, name: nameOf(other) } }, files);
			else if (draft) {
				const here = otherPhotos ? otherPhotos.section : section;
				void uploads.add(draft.target(place?.id ?? here), files);
			}
		},
		onphotos: (section) => bench?.dropOn(section)
	});
	/** Where the files go if they are dropped now. */
	const where = $derived(
		dragging.over?.kind === 'album'
			? nameOf(dragging.over.id)
			: otherAlbum
				? nameOf(coming?.album ?? '')
				: [
						albumName,
						sectionName(dragging.over?.id ?? (otherPhotos ? otherPhotos.section : section))
					]
						.filter(Boolean)
						.join(' › ')
	);
	const target = $derived(draft?.target(section));
</script>

<svelte:window
	bind:innerWidth={windowWidth}
	ondragenter={dragging.follow}
	ondragover={dragging.follow}
	ondragleave={dragging.leave}
	ondragend={dragging.end}
	ondrop={dragging.drop}
/>

<svelte:head>
	<title>{pageTitle(albumName, m.studio())}</title>
</svelte:head>

<!-- On phones in a row of its own. -->
{#snippet sides()}
	<ToggleGroup.Root
		type="single"
		variant="outline"
		class="shrink-0 max-sm:order-last max-sm:w-full lg:hidden"
		aria-label={m.studio_show()}
		bind:value={() => side, (next) => next && (side = next)}
	>
		<ToggleGroup.Item value="photos" class="max-sm:flex-1">{m.studio_photos()}</ToggleGroup.Item>
		<ToggleGroup.Item value="details" class="max-sm:flex-1">{m.studio_details()}</ToggleGroup.Item>
	</ToggleGroup.Root>
{/snippet}

{#snippet back()}
	<Button
		href={address({})}
		variant="ghost"
		size="icon"
		class="-mx-2 md:hidden"
		aria-label={m.studio_all_albums()}
	>
		<ArrowLeftIcon />
	</Button>
{/snippet}

{#snippet handle(panel: string)}
	<Resizable.Handle
		withHandle
		class="z-10 after:w-2 max-lg:hidden"
		aria-label={m.studio_resize({ panel })}
		onDraggingChange={(dragging: boolean) => !dragging && keepPanels()}
		onkeyup={keepPanels}
	/>
{/snippet}

<!-- The list and the sections stay in sight, so that people see where they can drop. -->
{#snippet cover()}
	{#if dragging.what}
		<div
			class="pointer-events-none absolute inset-x-2 top-0 bottom-2 z-20 flex items-center justify-center rounded-2xl border-2 border-dashed border-foreground bg-background/85 p-6 text-center font-medium text-balance"
		>
			{#if dragging.what === 'photos'}
				{draft?.album.sections.length ? m.drop_section() : m.drop_no_sections()}
			{:else if dragging.over?.kind !== 'album' && album?.storage !== 'active'}
				{m.storage_disconnected()}
			{:else}
				<span class="flex max-w-full flex-col items-center gap-3 wrap-anywhere">
					<ImageUpIcon class="size-8" />
					{m.drop_here({ where })}
				</span>
			{/if}
		</div>
	{/if}
{/snippet}

<div class="flex min-h-0 min-w-0 flex-1 flex-col">
	{#if data.list}
		<div class="min-h-0 flex-1" bind:clientWidth={width} style:--list="{panels.list}px">
			<Resizable.PaneGroup
				direction="horizontal"
				keyboardResizeBy={2}
				onLayoutChange={(layout: number[]) => void (outer = layout)}
			>
				<!-- Its own width until the page knows how wide it is, so that nothing moves then. -->
				<Resizable.Pane
					defaultSize={share(panels.list, width)}
					minSize={share(narrowest.list, width)}
					class={[
						'flex md:max-lg:w-72 md:max-lg:flex-none! md:max-lg:border-r',
						!width && 'lg:w-(--list) lg:flex-none!',
						deep && 'max-md:hidden'
					]}
				>
					<AlbumList
						list={data.list}
						query={data.query}
						page={data.page}
						open={otherAlbum ? coming?.album : album?.id}
						canCreate={data.canCreate}
						{dragging}
						address={(place: Place) => address({ album: album?.id, ...place })}
						onsearch={(query: string) =>
							// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
							void goto(address({ album: album?.id, ...asked?.filter, query, page: 1 }), {
								replace: true,
								reset: false
							})}
						making={!!data.choices}
						oncreate={() => (saveBar ? saveBar.whenSaved(choose) : choose())}
						class="w-full min-w-0"
					/>
				</Resizable.Pane>
				{@render handle(m.studio_all_albums())}
				<Resizable.Pane
					minSize={share(narrowest.photos + narrowest.details, width)}
					class={['relative flex min-w-0 flex-col', !deep && 'max-md:hidden']}
				>
					{#if otherAlbum}
						<!-- Lies over the open album, which stays until the next one is here. -->
						<div class="absolute inset-0 z-30 flex flex-col overflow-hidden bg-background">
							<div class="flex items-center gap-2 px-4 py-3">
								<h2 class="min-w-0 flex-1 truncate text-lg font-semibold">
									{nameOf(coming?.album ?? '')}
								</h2>
							</div>
							<div class="flex gap-2 px-4 pb-3">
								{#each [6, 8, 7] as width, index (index)}
									<Skeleton class="h-9" style="width: {width}rem" />
								{/each}
							</div>
							<TileSkeletons />
						</div>
					{/if}
					{#if album && draft && asked && target}
						<div
							class="min-h-0 flex-1"
							bind:clientWidth={workspaceWidth}
							style:--details="{panels.details}px"
						>
							<Resizable.PaneGroup
								direction="horizontal"
								keyboardResizeBy={2}
								onLayoutChange={(layout: number[]) => void (inner = layout)}
							>
								<Resizable.Pane
									minSize={share(narrowest.photos, workspaceWidth)}
									class={['flex min-w-0', side === 'details' && 'max-lg:hidden']}
								>
									<main class="flex min-w-0 flex-1 flex-col" aria-label={albumName}>
										<div class="flex flex-wrap items-center gap-2 px-4 py-3">
											{@render back()}
											<h1 class="min-w-0 flex-1 truncate text-lg font-semibold">{albumName}</h1>
											{@render sides()}
											{#if album.canManage}<Helpers album={album.id} />{/if}
											<UploadButton to={target} disabled={album.storage !== 'active'} />
										</div>
										{#key draft}
											<PhotoBench
												bind:this={bench}
												{draft}
												photos={asked}
												coming={otherAlbum ? {} : otherPhotos}
												{dragging}
												address={(place: Place) => address({ album: album.id, ...place })}
												{say}
												{cover}
											/>
										{/key}
									</main>
								</Resizable.Pane>
								{@render handle(m.studio_details())}
								<Resizable.Pane
									defaultSize={share(panels.details, workspaceWidth)}
									minSize={share(narrowest.details, workspaceWidth)}
									class={[
										'flex min-w-0',
										!workspaceWidth && 'lg:w-(--details) lg:flex-none!',
										side !== 'details' && 'max-lg:hidden'
									]}
								>
									<aside
										aria-label={m.studio_details()}
										class="relative flex min-w-0 flex-1 flex-col"
									>
										<div class="flex flex-wrap items-center gap-2 px-4 py-3 lg:hidden">
											{@render back()}
											<h2 class="min-w-0 flex-1 truncate text-lg font-semibold">{albumName}</h2>
											{@render sides()}
										</div>
										<div
											class="min-h-0 flex-1 overflow-y-auto"
											style:padding-bottom="{uploads.covers}px"
										>
											{#key draft}
												<AlbumDetails
													bind:this={details}
													{album}
													me={data.user?.id ?? ''}
													{draft}
													categories={data.categories}
													ongone={() => void gone()}
												/>
											{/key}
										</div>
										<div class="lg:hidden">{@render cover()}</div>
									</aside>
								</Resizable.Pane>
							</Resizable.PaneGroup>
						</div>
						{#key draft}
							<SaveBar
								bind:this={saveBar}
								{draft}
								onproblem={(field: 'name' | 'slug') => void correct(field)}
							/>
						{/key}
					{:else if data.choices}
						<main class="flex min-h-0 min-w-0 flex-1 flex-col">
							<div class="flex items-center gap-2 px-4 py-3">
								{@render back()}
								<h1 class="min-w-0 flex-1 truncate text-lg font-semibold">
									{m.studio_new_album()}
								</h1>
							</div>
							{#if data.choices.full}
								<AlbumsFull {...data.choices.full} />
							{:else}
								<NewAlbum
									{...data.choices}
									{creating}
									oncreate={(storage: StorageChoice) => void create(storage)}
								/>
							{/if}
						</main>
					{:else}
						<main class="relative flex min-w-0 flex-1">
							<Empty.Root>
								<Empty.Header>
									<Empty.Media variant="icon"><ImagesIcon /></Empty.Media>
									<Empty.Title>{m.studio_pick()}</Empty.Title>
								</Empty.Header>
							</Empty.Root>
						</main>
					{/if}
				</Resizable.Pane>
			</Resizable.PaneGroup>
		</div>
	{:else}
		<main class="flex flex-1 items-center justify-center p-4">
			<Empty.Root class="flex-none">
				<Empty.Header>
					<Empty.Media>
						<MovingPicture
							picture={{ moving: building, still: buildingStill }}
							class="h-44 w-auto"
						/>
					</Empty.Media>
					<Empty.Title>{m.studio_login()}</Empty.Title>
					<Empty.Description>{m.studio_login_why()}</Empty.Description>
				</Empty.Header>
				<Empty.Content>
					<Button href={loginPath(page.url)}>
						<LogInIcon data-icon="inline-start" />
						{m.login_title()}
					</Button>
				</Empty.Content>
			</Empty.Root>
		</main>
	{/if}
</div>

<!-- Always here, because screen readers only announce what changes inside it. -->
<div role="status" class="pointer-events-none fixed inset-x-3 top-18 z-60 flex justify-center">
	{#if message}
		<p
			class={[
				'rounded-md px-4 py-2 text-sm shadow-lg',
				message.failed ? 'bg-destructive text-white' : 'bg-foreground text-background'
			]}
		>
			{message.text}
		</p>
	{/if}
</div>
