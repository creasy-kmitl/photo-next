<script lang="ts">
	import HouseIcon from '@lucide/svelte/icons/house';
	import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
	import SearchIcon from '@lucide/svelte/icons/search';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import brokenLaptop from '#lib/assets/broken-laptop.svg';
	import wrongTurn from '#lib/assets/wrong-turn.svg';
	import wrongTurnStill from '#lib/assets/wrong-turn-still.svg';
	import MovingPicture from '#lib/components/moving-picture.svelte';
	import SiteFooter from '#lib/components/site-footer.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as InputGroup from '#lib/components/ui/input-group/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { pageTitle } from '#lib/site-name.js';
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
	<title>{pageTitle(title)}</title>
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 sm:px-6">
	<SiteHeader {user} />
	<main class="flex flex-1 flex-col items-center justify-center gap-6 pt-4 pb-16 text-center">
		<div class="relative flex w-full justify-center">
			<p
				class="text-[44vw] leading-none font-bold tracking-tighter text-primary select-none sm:text-[20rem]"
			>
				{error.status}
			</p>
			<MovingPicture
				picture={notFound
					? { moving: wrongTurn, still: wrongTurnStill }
					: { moving: brokenLaptop, still: brokenLaptop }}
				class="absolute -bottom-2 h-[62%] w-auto sm:h-[68%]"
			/>
		</div>
		<div class="flex flex-col gap-2">
			<h1 class="text-3xl font-semibold">{title}</h1>
			<p class="leading-relaxed text-muted-foreground">
				{notFound ? m.error_not_found_hint() : m.error_failed_hint()}
			</p>
		</div>
		{#if notFound}
			<form role="search" action={resolve('/')} class="w-full max-w-md">
				<InputGroup.Root class="h-11">
					<InputGroup.Input
						name="q"
						maxlength={100}
						autocomplete="off"
						enterkeyhint="search"
						class="pl-4 text-base"
						placeholder={m.albums_search()}
						aria-label={m.albums_search()}
					/>
					<InputGroup.Addon align="inline-end">
						<InputGroup.Button type="submit" variant="default" size="sm">
							<SearchIcon data-icon="inline-start" />
							{m.search()}
						</InputGroup.Button>
					</InputGroup.Addon>
				</InputGroup.Root>
			</form>
		{:else}
			<!-- Equal columns, so that both buttons are as wide as the longer one. -->
			<div class="grid auto-cols-fr grid-flow-col gap-3">
				<!-- A full page load, because the app itself may be what failed. -->
				<Button href={page.url.pathname + page.url.search} size="lg" data-sveltekit-reload>
					<RotateCwIcon data-icon="inline-start" />
					{m.error_retry()}
				</Button>
				<Button href={resolve('/')} variant="outline" size="lg">
					<HouseIcon data-icon="inline-start" />
					{m.page_home()}
				</Button>
			</div>
		{/if}
	</main>
	<SiteFooter {user} />
</div>
