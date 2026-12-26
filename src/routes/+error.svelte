<script lang="ts">
	import HouseIcon from '@lucide/svelte/icons/house';
	import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import brokenLaptop from '#lib/assets/broken-laptop.svg';
	import wrongTurn from '#lib/assets/wrong-turn.svg';
	import SiteFooter from '#lib/components/site-footer.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ErrorProps, LayoutData } from './$types';

	// Only the status decides what shows. The message is written for developers, and could tell
	// a hidden album apart from one that does not exist.
	let { error }: ErrorProps = $props();

	const notFound = $derived(error.status === 404);
	const title = $derived(notFound ? m.error_not_found() : m.error_failed());
	// Missing when the layout could not load its data.
	const user = $derived((page.data as Partial<LayoutData>).user ?? null);
</script>

<svelte:head>
	<title>{title} · CreasyPhoto NEXT</title>
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 sm:px-6">
	<SiteHeader {user} />
	<main class="flex flex-1 flex-col pt-2 pb-16">
		<Empty.Root class="px-0">
			<Empty.Header>
				<Empty.Media>
					<img src={notFound ? wrongTurn : brokenLaptop} alt="" class="h-48 w-auto" />
				</Empty.Media>
				<p class="text-muted-foreground">{error.status}</p>
				<h1><Empty.Title class="text-xl">{title}</Empty.Title></h1>
				<Empty.Description>
					{notFound ? m.error_not_found_hint() : m.error_failed_hint()}
				</Empty.Description>
			</Empty.Header>
			<Empty.Content class="flex-row justify-center">
				{#if !notFound}
					<!-- A full page load, because the app itself may be what failed. -->
					<Button href={page.url.pathname + page.url.search} data-sveltekit-reload>
						<RotateCwIcon data-icon="inline-start" />
						{m.error_retry()}
					</Button>
				{/if}
				<Button href={resolve('/')} variant="outline">
					<HouseIcon data-icon="inline-start" />
					{m.page_home()}
				</Button>
			</Empty.Content>
		</Empty.Root>
	</main>
	<SiteFooter {user} />
</div>
