<script lang="ts">
	import { page } from '$app/state';
	import SiteHeader from '#lib/components/site-header.svelte';
	import StudioMenu from '#lib/components/studio-admin/studio-menu.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	/** On phones an open person has the whole page. */
	const deep = $derived(Boolean(page.params.person));
</script>

<div class="flex h-dvh flex-col">
	<div class="border-b px-4"><SiteHeader user={data.user} /></div>
	<div class="flex min-h-0 flex-1 max-md:flex-col">
		<StudioMenu appeals={data.appeals ?? 0} class={{ 'max-md:hidden': deep }} />
		{@render children()}
	</div>
</div>
