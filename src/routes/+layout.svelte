<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import touchIcon from '#lib/assets/apple-touch-icon.png';
	import { onMount } from 'svelte';
	import LoadingBar from '#lib/components/loading-bar.svelte';
	import LoadingScene from '#lib/components/loading-scene.svelte';
	import { preloadLoadingPicture } from '#lib/loading-picture.js';
	import { slowNavigation } from '#lib/slow-navigation.svelte.js';
	import { uploads } from '#lib/uploads.svelte.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// A change of the same page, such as a search on the home page, shows its own wait.
	const slow = slowNavigation((from, to) => from?.route.id !== to.route.id);

	onMount(preloadLoadingPicture);
</script>

<svelte:head>
	<link rel="icon" href={favicon} type="image/svg+xml" />
	<link rel="apple-touch-icon" href={touchIcon} />
</svelte:head>

{@render children()}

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
