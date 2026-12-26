<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import AccountLink from '#lib/components/account-link.svelte';
	import LanguageSwitcher from '#lib/components/language-switcher.svelte';
	import Logo from '#lib/components/logo.svelte';

	let { user }: { user: { name: string } | null } = $props();
</script>

<header class="flex h-16 shrink-0 items-center justify-between gap-4">
	<a
		href={resolve('/')}
		class="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
	>
		<Logo />
	</a>
	<div class="flex items-center gap-3">
		<LanguageSwitcher />
		{#if page.route.id !== '/login'}
			<AccountLink {user} />
		{/if}
	</div>
</header>
