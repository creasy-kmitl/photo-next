<script lang="ts">
	import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
	import ImageUpIcon from '@lucide/svelte/icons/image-up';
	import ImagesIcon from '@lucide/svelte/icons/images';
	import LogInIcon from '@lucide/svelte/icons/log-in';
	import { onMount, tick } from 'svelte';
	import { goto, invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import { createApi } from '#lib/api.js';
	import building from '#lib/assets/building.svg';
	import buildingStill from '#lib/assets/building-still.svg';
	import MovingPicture from '#lib/components/moving-picture.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import AlbumDetails from '#lib/components/studio/album-details.svelte';
	import AlbumList from '#lib/components/studio/album-list.svelte';
	import { Dragging } from '#lib/components/studio/dragging.svelte.js';
	import PhotoBench from '#lib/components/studio/photo-bench.svelte';
	import UploadButton from '#lib/components/studio/upload-button.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { localized } from '#lib/localized.js';
	import { loginPath } from '#lib/login-path.js';
	import { m } from '#lib/paraglide/messages.js';
	import { uploads } from '#lib/uploads.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const album = $derived(data.album);
	const albumName = $derived(album && localized(album.name, album.nameEn));
	const asked = $derived(data.photos);
	const section = $derived(asked?.filter.section);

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
	let details = $state<{ typeName: () => void }>();
	let bench = $state<{ dropOn: (section: string) => void }>();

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

	let creating = $state(false);
	async function create() {
		creating = true;
		const { data: made, error } = await createApi(location.origin)
			.v1.albums.post({ name: m.studio_new_album() })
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
			say(code === 'storage-needed' ? m.studio_storage_needed() : m.studio_create_failed(), true);
		}
		creating = false;
	}
	async function deleted() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
		await goto(address({}), { invalidate: ['studio:albums'] });
	}

	const nameOf = (id: string) => {
		const found = data.list?.albums.find((album) => album.id === id);
		return found ? localized(found.name, found.nameEn) : '';
	};
	const sectionName = (slug?: string) => {
		const found = album?.sections.find((section) => section.slug === slug);
		return found && localized(found.name, found.nameEn);
	};
	const dragging = new Dragging({
		anywhere: () => album?.storage === 'active',
		onfiles: (files, place) => {
			if (place?.kind === 'album')
				void uploads.add({ album: { id: place.id, name: nameOf(place.id) } }, files);
			else if (album)
				void uploads.add(
					{ album: { id: album.id, name: album.name }, section: place?.id ?? section },
					files
				);
		},
		onphotos: (section) => bench?.dropOn(section)
	});
	/** Where the files go if they are dropped now. */
	const where = $derived(
		dragging.over?.kind === 'album'
			? nameOf(dragging.over.id)
			: [albumName, sectionName(dragging.over?.id ?? section)].filter(Boolean).join(' › ')
	);
	const target = $derived(album && { album: { id: album.id, name: album.name }, section });
</script>

<svelte:window
	ondragenter={dragging.follow}
	ondragover={dragging.follow}
	ondragleave={dragging.leave}
	ondragend={dragging.end}
	ondrop={dragging.drop}
/>

<svelte:head>
	<title>{albumName ? `${albumName} · ` : ''}{m.studio()} · CreasyPhoto NEXT</title>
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

<!-- The list and the sections stay in sight, so that people see where they can drop. -->
{#snippet cover()}
	{#if dragging.what}
		<div
			class="pointer-events-none absolute inset-x-2 top-0 bottom-2 z-20 flex items-center justify-center rounded-2xl border-2 border-dashed border-foreground bg-background/85 p-6 text-center font-medium text-balance"
		>
			{#if dragging.what === 'photos'}
				{album?.sections.length ? m.drop_section() : m.drop_no_sections()}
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

<div class="flex h-dvh flex-col">
	<div class="border-b px-4"><SiteHeader user={data.user} /></div>
	{#if data.list}
		<div class="flex min-h-0 flex-1">
			<AlbumList
				list={data.list}
				query={data.query}
				page={data.page}
				open={album?.id}
				isAdmin={data.isAdmin}
				{creating}
				{dragging}
				address={(place: Place) => address({ album: album?.id, ...place })}
				onsearch={(query: string) =>
					// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
					void goto(address({ album: album?.id, ...asked?.filter, query, page: 1 }), {
						replace: true,
						reset: false
					})}
				oncreate={() => void create()}
				class={`w-full shrink-0 md:w-72 md:border-r ${album ? 'max-md:hidden' : ''}`}
			/>
			{#if album && asked && target}
				<main
					class={['flex min-w-0 flex-1 flex-col', side === 'details' && 'max-lg:hidden']}
					aria-label={albumName}
				>
					<div class="flex flex-wrap items-center gap-2 px-4 py-3">
						{@render back()}
						<h1 class="min-w-0 flex-1 truncate text-lg font-semibold">{albumName}</h1>
						{@render sides()}
						<UploadButton to={target} disabled={album.storage !== 'active'} />
					</div>
					{#key album.id}
						<PhotoBench
							bind:this={bench}
							{album}
							photos={asked}
							isAdmin={data.isAdmin}
							{dragging}
							address={(place: Place) => address({ album: album.id, ...place })}
							onchange={refresh}
							{say}
							{cover}
						/>
					{/key}
				</main>
				<aside
					aria-label={m.studio_details()}
					class={[
						'relative min-w-0 flex-col lg:flex lg:w-88 lg:shrink-0 lg:border-l',
						side === 'details' ? 'flex max-lg:flex-1' : 'hidden'
					]}
				>
					<div class="flex flex-wrap items-center gap-2 px-4 py-3 lg:hidden">
						{@render back()}
						<h2 class="min-w-0 flex-1 truncate text-lg font-semibold">{albumName}</h2>
						{@render sides()}
					</div>
					<div class="min-h-0 flex-1 overflow-y-auto">
						{#key album.id}
							<AlbumDetails
								bind:this={details}
								{album}
								categories={data.categories}
								isAdmin={data.isAdmin}
								onchange={refresh}
								ondeleted={() => void deleted()}
							/>
						{/key}
					</div>
					<div class="lg:hidden">{@render cover()}</div>
				</aside>
			{:else}
				<main class="relative flex min-w-0 flex-1 max-md:hidden">
					<Empty.Root>
						<Empty.Header>
							<Empty.Media variant="icon"><ImagesIcon /></Empty.Media>
							<Empty.Title>{m.studio_pick()}</Empty.Title>
						</Empty.Header>
					</Empty.Root>
				</main>
			{/if}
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
