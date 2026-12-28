<script lang="ts">
	import AlbumAbout from '#lib/components/album/album-about.svelte';
	import PhotoSkeletons from '#lib/components/album/photo-skeletons.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import type { KnownAlbum } from '#lib/known-albums.js';
	import { localized } from '#lib/localized.js';
	import type { Me } from '#lib/me.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PhotoLayout } from '#lib/photo-layout.js';
	import { pageTitle } from '#lib/site-name.js';

	/** The page of an album that is on its way, with what the card of the album already said. */
	type Props = { known?: KnownAlbum; user: Me | null; layout: PhotoLayout };
	let { known, user, layout }: Props = $props();
</script>

<svelte:head>
	<title>{pageTitle(known && localized(known.name, known.nameEn))}</title>
</svelte:head>

<!-- The same places as in `album-page.svelte`, so that nothing moves when the rest is here. -->
<div class="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 sm:px-6">
	<SiteHeader {user} />
	<main class="flex flex-1 flex-col gap-6 pt-3 pb-16">
		<p class="sr-only" role="status">{m.loading()}</p>
		{#snippet buttons()}
			<div class="grid shrink-0 auto-cols-fr grid-flow-col gap-3 self-start">
				<Skeleton class="h-9 w-26" />
				<Skeleton class="h-9 w-26" />
			</div>
		{/snippet}
		{#if known}
			<AlbumAbout album={{ ...known, category: null, tags: [] }} {buttons} />
		{:else}
			<div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
				<div class="flex items-center gap-4">
					<Skeleton class="size-16 rounded-xl sm:size-20" />
					<div class="flex flex-col gap-2">
						<Skeleton class="h-8 w-56" />
						<Skeleton class="h-4 w-36" />
					</div>
				</div>
				{@render buttons()}
			</div>
		{/if}
		<div class="flex items-center gap-2 overflow-hidden sm:gap-3">
			{#each [6, 7, 6] as width, index (index)}
				<Skeleton class="h-11 shrink-0 rounded-album" style="width: {width}rem" />
			{/each}
			<Skeleton class="ml-auto h-11 w-28 shrink-0 rounded-album max-sm:hidden" />
		</div>
		<PhotoSkeletons count={known?.photos ?? 30} {layout} />
	</main>
</div>
