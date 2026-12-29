<script lang="ts">
	import CameraIcon from '@lucide/svelte/icons/camera';
	import ImagesIcon from '@lucide/svelte/icons/images';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { AlbumPhoto } from '#lib/album-photos.svelte.js';
	import seeking from '#lib/assets/seeking.svg';
	import seekingStill from '#lib/assets/seeking-still.svg';
	import unplugged from '#lib/assets/unplugged.svg';
	import unpluggedStill from '#lib/assets/unplugged-still.svg';
	import LoginDialog from '#lib/components/album/login-dialog.svelte';
	import FaceSearch from '#lib/components/faces/face-search.svelte';
	import MovingPicture from '#lib/components/moving-picture.svelte';
	import PageHead from '#lib/components/page-head.svelte';
	import PhotoSortMenu from '#lib/components/photo-sort-menu.svelte';
	import SiteFooter from '#lib/components/site-footer.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { blurBehind } from '#lib/blur.js';
	import { foundFaces, type FoundAlbum } from '#lib/found-faces.svelte.js';
	import { localized } from '#lib/localized.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { keepPhotoSort, type PhotoSort } from '#lib/photo-sort.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const locale = getLocale() === 'th' ? 'th-TH' : 'en-GB';
	const number = new Intl.NumberFormat(locale);
	const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
	const photosText = (count: number) => m.album_photos({ count, text: number.format(count) });

	// The same order as in the albums, which remember it on this device.
	let sort = $derived(data.sort);
	const inOrder = <T,>(list: T[]) => (sort === 'oldest' ? list.toReversed() : list);
	const found = $derived(foundFaces.all);
	const albums = $derived(inOrder(found?.albums ?? []));
	const total = $derived(albums.reduce((sum, { photos }) => sum + photos.length, 0));
	const shownPhotos = 5;

	let finding = $state(false);
	let askingToLogIn = $state(false);
	const search = () => (data.user ? (finding = true) : (askingToLogIn = true));
	function keep(albums: FoundAlbum[], face: string) {
		foundFaces.keepAll(albums, face);
		finding = false;
	}
	const open = (album: string, photo?: { index: number }) =>
		void goto(resolve('/album/[album]', { album }), {
			state: { faces: 'mine', ...(photo && { photo }) }
		});
</script>

<PageHead
	title={m.faces_mine()}
	description={m.faces_page_about()}
	path="/my-photos"
	listed={false}
/>

{#snippet tile(album: string, photo: AlbumPhoto, index: number)}
	<button
		type="button"
		aria-label={m.photo_number({ number: index + 1 })}
		onclick={() => open(album, { index })}
		class={[
			'relative aspect-square cursor-pointer overflow-hidden rounded-album bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
			index > 2 && 'max-sm:hidden'
		]}
		style={blurBehind(photo.blurUrl)}
	>
		{#if photo.thumbUrl}
			<img
				src={photo.thumbUrl}
				alt=""
				loading="lazy"
				class="absolute inset-0 size-full object-cover object-[50%_15%]"
			/>
		{/if}
	</button>
{/snippet}

<div class="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 sm:px-6">
	<SiteHeader user={data.user} />
	<main class="flex flex-1 flex-col gap-8 pt-3 pb-16">
		<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
			<div class="flex flex-col gap-1">
				<h1 class="text-2xl font-semibold">{m.faces_mine()}</h1>
				{#if total}
					<p class="text-sm text-muted-foreground">
						{m.faces_found({
							photos: photosText(total),
							albums: m.faces_albums({ count: albums.length, text: number.format(albums.length) })
						})} · {m.faces_maybe()}
					</p>
				{/if}
			</div>
			{#if total}
				<div class="grid auto-cols-fr grid-flow-col gap-3">
					<PhotoSortMenu
						{sort}
						onselect={(next: PhotoSort) => {
							keepPhotoSort(next);
							sort = next;
						}}
					/>
					<Button variant="outline" class="bg-transparent" onclick={search}>
						<CameraIcon data-icon="inline-start" />
						{m.faces_again()}
					</Button>
				</div>
			{/if}
		</div>
		{#each albums as album (album.slug)}
			<section class="flex flex-col gap-3">
				<div class="flex items-center justify-between gap-3">
					<div class="min-w-0">
						<h2 class="truncate font-medium">{localized(album.name, album.nameEn)}</h2>
						{#if album.date}
							<p class="text-sm text-muted-foreground">{date.format(new Date(album.date))}</p>
						{/if}
					</div>
					<Button
						variant="outline"
						size="sm"
						class="bg-transparent"
						onclick={() => open(album.slug)}
					>
						<ImagesIcon data-icon="inline-start" />
						{m.faces_show({ count: number.format(album.photos.length) })}
					</Button>
				</div>
				<div class="grid grid-cols-3 gap-2.5 sm:grid-cols-5 sm:gap-3.5">
					{#each inOrder(album.photos).slice(0, shownPhotos) as photo, index (photo.id)}
						{@render tile(album.slug, photo, index)}
					{/each}
				</div>
			</section>
		{:else}
			<Empty.Root class="flex-none rounded-2xl border" role="status">
				<Empty.Header>
					<Empty.Media>
						{#if found}
							<MovingPicture
								picture={{ moving: unplugged, still: unpluggedStill }}
								class="h-44 w-auto"
							/>
						{:else}
							<MovingPicture
								picture={{ moving: seeking, still: seekingStill }}
								class="aspect-480/130 w-80 rounded-2xl"
							/>
						{/if}
					</Empty.Media>
					<Empty.Title>{found ? m.faces_none() : m.faces_mine_find()}</Empty.Title>
					<Empty.Description>{found ? m.faces_none_hint() : m.faces_start()}</Empty.Description>
				</Empty.Header>
				{#if data.faces.total}
					<Empty.Content>
						<Button onclick={search}>
							<CameraIcon data-icon="inline-start" />
							{found ? m.faces_again() : m.faces_home()}
						</Button>
					</Empty.Content>
				{/if}
			</Empty.Root>
		{/each}
	</main>
	<SiteFooter user={data.user} />
</div>

{#if finding}
	<FaceSearch
		albums={data.faces}
		pictures={data.faces.covers}
		onfound={keep}
		onlogin={() => ((finding = false), (askingToLogIn = true))}
		onclose={() => (finding = false)}
	/>
{/if}
{#if askingToLogIn}
	<LoginDialog bind:open={askingToLogIn} returnTo={page.url.pathname} reason="faces" />
{/if}
