<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import touchIcon from '#lib/assets/apple-touch-icon.png';
	import { onMount } from 'svelte';
	import { navigating, page } from '$app/state';
	import { forgetArrivals, startArriving } from '#lib/arriving.svelte.js';
	import LoadingBar from '#lib/components/loading-bar.svelte';
	import LoadingScene from '#lib/components/loading-scene.svelte';
	import PageComing from '#lib/components/page-coming.svelte';
	import { preloadLoadingPicture } from '#lib/loading-picture.js';
	import { atOnce, slowNavigation } from '#lib/slow-navigation.svelte.js';
	import { uploads } from '#lib/uploads.svelte.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	// Pages that the server has to allow first. The others are here at once and show their own wait,
	// and so do the parts of the account page and of the studio.
	const part = (id?: string | null) => id?.split('/')[1];
	const another: Parameters<typeof slowNavigation>[0] = (from, to) =>
		part(from?.route.id) !== part(to.route.id);
	const waiting = slowNavigation(another, atOnce);
	const slow = slowNavigation(another, 3000);

	onMount(() => {
		startArriving();
		preloadLoadingPicture();
	});
	// Albums can be changed there, and the lists must not show how they were.
	$effect(() => {
		if (page.route.id?.startsWith('/studio')) forgetArrivals();
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} type="image/svg+xml" />
	<link rel="apple-touch-icon" href={touchIcon} />
</svelte:head>

<!-- Hidden and not removed, because the new page can still turn out to be somewhere else. -->
<div class={waiting.current ? 'hidden' : 'contents'}>{@render children()}</div>
{#if waiting.current && !slow.current}
	<PageComing route={navigating.to?.route.id ?? ''} user={data.user} />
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
