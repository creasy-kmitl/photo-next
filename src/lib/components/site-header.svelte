<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import AccountLink from '#lib/components/account-link.svelte';
	import LanguageSwitcher from '#lib/components/language-switcher.svelte';
	import Logo from '#lib/components/logo.svelte';
	import { topBar } from '#lib/top-bar.svelte.js';

	/**
	 * `search`: a search box for the bar, for as long as the one on the page is out of sight. The page
	 * then has its own row below the bar, which draws the line under both.
	 */
	let { user, search }: { user: { name: string } | null; search?: Snippet } = $props();
</script>

<svelte:window onscroll={topBar.follow} onfocusin={topBar.showForKeyboard} />

<!-- Leaves on the way down the page and comes back on the way up. It keeps its place in the page,
     so nothing below it moves. -->
<header class="pointer-events-none sticky top-0 z-40 h-16 shrink-0">
	<div
		data-top-bar
		class={[
			'pointer-events-auto relative flex h-full items-center gap-3 transition-[translate] duration-200 ease-out full-width-background motion-reduce:transition-none sm:gap-4',
			topBar.scrolled && !search && 'full-width-line',
			topBar.away && '-translate-y-26 motion-reduce:translate-y-0'
		]}
	>
		<a
			href={resolve('/')}
			class="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			<Logo />
		</a>
		<div class="min-w-0 flex-1">
			{#if search}
				<div
					class="mx-auto max-w-md animate-in duration-200 fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
				>
					{@render search()}
				</div>
			{/if}
		</div>
		<div class="flex shrink-0 items-center gap-3">
			<!-- On phones the search box takes its place. The footer has the languages too. -->
			<div class={[search && 'max-sm:hidden']}><LanguageSwitcher /></div>
			{#if page.route.id !== '/login'}
				<AccountLink {user} />
			{/if}
		</div>
	</div>
</header>
