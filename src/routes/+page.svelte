<script lang="ts">
	import ImagesIcon from '@lucide/svelte/icons/images';
	import SearchIcon from '@lucide/svelte/icons/search';
	import XIcon from '@lucide/svelte/icons/x';
	import { afterNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { createApi } from '#lib/api.js';
	import unplugged from '#lib/assets/unplugged.svg';
	import AccountLink from '#lib/components/account-link.svelte';
	import AlbumCard from '#lib/components/album-card.svelte';
	import LanguageSwitcher from '#lib/components/language-switcher.svelte';
	import Logo from '#lib/components/logo.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as InputGroup from '#lib/components/ui/input-group/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// These start over whenever the page loads new data.
	let albums = $derived(data.albums);
	let next = $derived(data.next);
	let loading = $state(false);
	let failed = $state(false);

	let query = $state(page.url.searchParams.get('q') ?? '');
	let timer: ReturnType<typeof setTimeout> | undefined;

	const noAlbums = $derived(!data.filtered && !albums.length);

	/** The address of a search for what is in the box now, within one category. */
	function address(category: string) {
		const filter = Object.entries({ q: query.trim(), category }).filter(([, value]) => value);
		return filter.length ? `/?${new URLSearchParams(filter)}` : '/';
	}

	function search(delay = 0) {
		clearTimeout(timer);
		timer = setTimeout(() => {
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
			void goto(address(data.category), { replace: true, reset: false });
		}, delay);
	}

	// While someone types, the box is ahead of the page. After any other navigation, follow the page.
	afterNavigate(({ type }) => {
		failed = false;
		if (type === 'goto') return;
		clearTimeout(timer);
		query = data.q;
	});

	async function showOlder() {
		const from = data;
		loading = true;
		failed = false;
		const result = await createApi(page.url.origin)
			.v1.albums.get({ query: { q: from.q, category: from.category, after: next ?? undefined } })
			.catch(() => null);
		loading = false;
		// The search changed while this was loading.
		if (from !== data) return;
		if (!result?.data) {
			failed = true;
			return;
		}
		albums = [...albums, ...result.data.albums];
		next = result.data.next;
	}
</script>

<svelte:head>
	<title>CreasyPhoto NEXT</title>
</svelte:head>

{#snippet categoryLink(slug: string, name: string)}
	<Button
		href={address(slug)}
		variant="outline"
		size="lg"
		class="bg-transparent aria-[current]:bg-foreground aria-[current]:text-background"
		aria-current={slug === data.category ? 'true' : undefined}
		data-sveltekit-reset={false}
	>
		{name}
	</Button>
{/snippet}

<div class="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 sm:px-6">
	<header class="flex h-16 shrink-0 items-center justify-between gap-4">
		<Logo />
		<div class="flex items-center gap-3">
			<LanguageSwitcher />
			<AccountLink user={data.user} />
		</div>
	</header>

	<main class="flex flex-1 flex-col gap-5 pt-2 pb-16">
		<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
			<h1 class="text-2xl font-semibold">{m.albums_title()}</h1>
			{#if !noAlbums}
				<form
					role="search"
					action="/"
					class="w-full sm:max-w-xs"
					onsubmit={(event) => {
						event.preventDefault();
						search();
					}}
				>
					{#if data.category}
						<input type="hidden" name="category" value={data.category} />
					{/if}
					<InputGroup.Root class="h-11">
						<InputGroup.Addon><SearchIcon /></InputGroup.Addon>
						<InputGroup.Input
							bind:value={query}
							oninput={() => search(250)}
							name="q"
							maxlength={100}
							autocomplete="off"
							enterkeyhint="search"
							class="text-base"
							placeholder={m.albums_search()}
							aria-label={m.albums_search()}
						/>
						{#if query}
							<InputGroup.Addon align="inline-end">
								<InputGroup.Button
									size="icon-xs"
									aria-label={m.albums_search_clear()}
									onclick={() => {
										query = '';
										search();
									}}
								>
									<XIcon />
								</InputGroup.Button>
							</InputGroup.Addon>
						{/if}
					</InputGroup.Root>
				</form>
			{/if}
		</div>

		{#if data.categories.length}
			<nav
				aria-label={m.albums_category()}
				class="-mx-4 flex shrink-0 [scrollbar-width:none] gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0.5"
			>
				{@render categoryLink('', m.albums_all())}
				{#each data.categories as { slug, name } (slug)}
					{@render categoryLink(slug, name)}
				{/each}
			</nav>
		{/if}

		{#if albums.length}
			<div class="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-4">
				{#each albums as album, index (album.slug)}
					<AlbumCard {album} large={index === 0 && !data.filtered} />
				{/each}
			</div>
		{:else if noAlbums}
			<Empty.Root class="flex-none border">
				<Empty.Header>
					<Empty.Media variant="icon"><ImagesIcon /></Empty.Media>
					<Empty.Title>{m.albums_none()}</Empty.Title>
					<Empty.Description>{m.albums_none_hint()}</Empty.Description>
				</Empty.Header>
			</Empty.Root>
		{:else}
			<Empty.Root class="flex-none border" role="status">
				<Empty.Header>
					<Empty.Media><img src={unplugged} alt="" class="h-44 w-auto" /></Empty.Media>
					<Empty.Title>{m.albums_not_found()}</Empty.Title>
				</Empty.Header>
				<Empty.Content>
					<Button href="/" variant="outline">{m.albums_show_all()}</Button>
				</Empty.Content>
			</Empty.Root>
		{/if}

		{#if next}
			<div class="mt-4 flex flex-col items-center gap-3">
				{#if failed}
					<p role="alert" class="text-sm text-destructive">{m.albums_older_failed()}</p>
				{/if}
				<Button variant="outline" size="lg" disabled={loading} onclick={showOlder}>
					{m.albums_older()}
				</Button>
			</div>
		{/if}
	</main>

	<footer class="border-t py-6 text-sm text-muted-foreground">{m.footer()}</footer>
</div>
