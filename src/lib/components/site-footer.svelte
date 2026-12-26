<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import LanguageSwitcher from '#lib/components/language-switcher.svelte';
	import Logo from '#lib/components/logo.svelte';
	import { loginPath } from '#lib/login-path.js';
	import { m } from '#lib/paraglide/messages.js';

	/** `compact` keeps only the owner and the two legal links. */
	let { user, compact = false }: { user: { name: string } | null; compact?: boolean } = $props();

	const link = 'rounded-sm hover:text-foreground hover:underline underline-offset-4';
</script>

<footer class="border-t text-sm text-muted-foreground {compact ? 'py-6' : 'py-8'}">
	{#if !compact}
		<div class="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
			<div class="flex max-w-lg flex-col gap-3">
				<span class="text-foreground"><Logo class="h-7" /></span>
				<p class="leading-relaxed text-pretty">{m.footer()}</p>
			</div>
			<nav aria-label={m.footer_links()} class="flex flex-wrap gap-x-6 gap-y-3">
				<a href={resolve('/')} class={link}>{m.albums_title()}</a>
				{#if user}
					<a href={resolve('/account/[[section]]', {})} class={link}>{m.account_title()}</a>
				{:else}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- loginPath() starts at the root -->
					<a href={loginPath(page.url)} class={link}>{m.login_title()}</a>
				{/if}
				<a href="https://creasy.club" class={link}>creasy.club</a>
			</nav>
		</div>
	{/if}
	<div
		class="flex flex-col gap-4 text-xs {compact
			? ''
			: 'mt-8'} sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
	>
		<p>{m.footer_owner({ year: new Date().getFullYear() })}</p>
		<div class="flex flex-wrap items-center gap-x-6 gap-y-2">
			<a href={resolve('/privacy')} class={link}>{m.privacy_title()}</a>
			<a href={resolve('/terms')} class={link}>{m.terms_title()}</a>
			{#if !compact}
				<div class="-mx-3 text-foreground"><LanguageSwitcher small /></div>
			{/if}
		</div>
	</div>
</footer>
