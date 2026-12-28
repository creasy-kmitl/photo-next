<script lang="ts">
	import { arriving } from '#lib/arriving.svelte.js';
	import AlbumComing from '#lib/components/album/album-coming.svelte';
	import AlbumPage from '#lib/components/album/album-page.svelte';
	import { knownAlbum } from '#lib/known-albums.js';
	import type { PageProps } from './$types';

	let { data, params }: PageProps = $props();

	const content = arriving(() => data.content);
	/** While another section is on its way, the album stays as it is. */
	const shown = $derived(content.last?.album.slug === params.album ? content.last : undefined);
</script>

{#if shown}
	{#key shown.album.id}
		<AlbumPage
			data={shown}
			user={data.user}
			savedLayout={data.layout}
			next={content.current ? undefined : data.asked}
		/>
	{/key}
{:else}
	<AlbumComing known={knownAlbum(params.album)} user={data.user} layout={data.layout} />
{/if}
