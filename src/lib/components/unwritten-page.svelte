<script lang="ts">
	import HouseIcon from '@lucide/svelte/icons/house';
	import { resolve } from '$app/paths';
	import SiteFooter from '#lib/components/site-footer.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { Me } from '#lib/me.js';
	import { m } from '#lib/paraglide/messages.js';
	import { pageTitle } from '#lib/site-name.js';

	/** Holds the address of a page until its text is written. */
	let { title, user }: { title: string; user: Me | null } = $props();
</script>

<svelte:head>
	<title>{pageTitle(title)}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 sm:px-6">
	<SiteHeader {user} />
	<main class="flex flex-1 flex-col items-start gap-4 py-16">
		<h1 class="text-2xl font-semibold">{title}</h1>
		<p class="text-muted-foreground">{m.page_unwritten()}</p>
		<Button href={resolve('/')} variant="outline">
			<HouseIcon data-icon="inline-start" />
			{m.page_home()}
		</Button>
	</main>
	<SiteFooter {user} />
</div>
