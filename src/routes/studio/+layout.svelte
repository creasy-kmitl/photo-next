<script lang="ts">
	import { navigating, page } from '$app/state';
	import RowSkeletons from '#lib/components/row-skeletons.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import StudioMenu from '#lib/components/studio-admin/studio-menu.svelte';
	import { atOnce, slowNavigation } from '#lib/slow-navigation.svelte.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	/** On phones an open album or person has the whole page. */
	const deep = $derived(Boolean(page.params.album ?? page.params.person ?? page.params.request));
	/** Another part of the studio is on its way. */
	const waiting = slowNavigation(
		(from, to) => to.route.id?.startsWith('/studio') === true && from?.route.id !== to.route.id,
		atOnce
	);
</script>

<div class="flex h-dvh flex-col">
	<div class="border-b px-4"><SiteHeader user={data.user} /></div>
	<div class="flex min-h-0 flex-1 max-md:flex-col">
		{#if data.waiting}
			<StudioMenu
				waiting={data.waiting}
				path={(waiting.current && navigating.to?.url.pathname) || page.url.pathname}
				class={{ 'max-md:hidden': deep }}
			/>
		{/if}
		<div class={waiting.current ? 'hidden' : 'contents'}>{@render children()}</div>
		{#if waiting.current}
			<div class="w-full p-3 md:w-80 md:border-r"><RowSkeletons count={10} /></div>
		{/if}
	</div>
</div>
