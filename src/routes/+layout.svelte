<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import touchIcon from '#lib/assets/apple-touch-icon.png';
	import { onMount } from 'svelte';
	import { navigating, page } from '$app/state';
	import { forgetArrivals, startArriving } from '#lib/arriving.svelte.js';
	import LoadingBar from '#lib/components/loading-bar.svelte';
	import LoadingScene from '#lib/components/loading-scene.svelte';
	import NewYear from '#lib/components/new-year/new-year.svelte';
	import { belowBar } from '#lib/new-year/below-bar.js';
	import PageComing from '#lib/components/page-coming.svelte';
	import { foundFaces } from '#lib/found-faces.svelte.js';
	import { preloadLoadingPicture } from '#lib/loading-picture.js';
	import { atOnce, slowNavigation } from '#lib/slow-navigation.svelte.js';
	import { uploads } from '#lib/uploads.svelte.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	// Another page. The parts of the account page and of the studio show their own wait.
	const part = (id?: string | null) => id?.split('/')[1];
	const another: Parameters<typeof slowNavigation>[0] = (from, to) =>
		part(from?.route.id) !== part(to.route.id);
	// Pages that the server has to allow first. The others open at once and show their own wait.
	const asksFirst = ['login', 'account', 'studio'];
	const waiting = slowNavigation(
		(from, to) => another(from, to) && asksFirst.includes(part(to.route.id) ?? ''),
		atOnce
	);
	const slow = slowNavigation(another, 3000);

	onMount(() => {
		startArriving();
		preloadLoadingPicture();
	});
	// What someone found of themselves is not for the next person on this device.
	const userId = $derived(data.user?.id);
	$effect(() => {
		void userId;
		return () => foundFaces.forget();
	});
	// Albums, and the names on photos, can be changed there. Nobody may see how they were.
	const changesThings = $derived(['account', 'studio'].includes(part(page.route.id) ?? ''));
	$effect(() => {
		if (changesThings) forgetArrivals();
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} type="image/svg+xml" />
	<link rel="apple-touch-icon" href={touchIcon} />
</svelte:head>

<NewYear />
<div class="contents" inert={waiting.current}>{@render children()}</div>
{#if waiting.current && !slow.current}
	<!-- Lies over the old page, which keeps its height, so that people find their place on the way back. -->
	<div
		class="fixed inset-0 z-40 overflow-hidden bg-background"
		style:top="{belowBar()}px"
		data-page-coming
	>
		<PageComing route={navigating.to?.route.id ?? ''} user={data.user} />
	</div>
{/if}

<!-- Here, so that photos go on uploading while people look at other pages. -->
{#if uploads.items.length || uploads.tight}
	{#await import('#lib/components/studio/upload-panel.svelte') then { default: UploadPanel }}
		<UploadPanel />
	{/await}
{/if}

<LoadingBar />
<!-- Always here, because screen readers only announce what changes inside it. -->
<div role="status">
	{#if slow.current}
		<div class="fixed inset-0 z-50 flex items-center justify-center bg-background p-4">
			<LoadingScene />
		</div>
	{/if}
</div>
