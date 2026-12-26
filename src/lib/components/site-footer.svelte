<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import LanguageSwitcher from '#lib/components/language-switcher.svelte';
	import Logo from '#lib/components/logo.svelte';
	import { loginPath } from '#lib/login-path.js';
	import { m } from '#lib/paraglide/messages.js';

	let { user }: { user: { name: string } | null } = $props();

	const link = 'rounded-sm hover:text-foreground hover:underline underline-offset-4';
</script>

<footer class="border-t py-8 text-sm text-muted-foreground">
	<div class="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
		<div class="flex max-w-lg flex-col gap-3">
			<span class="text-foreground"><Logo class="h-7" /></span>
			<p class="leading-relaxed text-pretty">{m.footer()}</p>
		</div>
		<nav aria-label={m.footer_links()} class="flex flex-wrap gap-x-6 gap-y-3">
			<a href={resolve('/')} class={link}>{m.albums_title()}</a>
			{#if user}
				<a href={resolve('/account')} class={link}>{m.account_title()}</a>
			{:else if page.route.id !== '/login'}
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- loginPath() starts at the root -->
				<a href={loginPath(page.url)} class={link}>{m.login_title()}</a>
			{/if}
			<a href="https://creasy.club" class={link}>creasy.club</a>
		</nav>
	</div>
	<div
		class="mt-8 flex flex-col gap-4 text-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
	>
		<p>{m.footer_owner({ year: new Date().getFullYear() })}</p>
		<div class="flex flex-wrap items-center gap-x-6 gap-y-2">
			<a href={resolve('/privacy')} class={link}>{m.privacy_title()}</a>
			<a href={resolve('/terms')} class={link}>{m.terms_title()}</a>
			<div class="-mx-3 text-foreground"><LanguageSwitcher /></div>
		</div>
	</div>
</footer>
