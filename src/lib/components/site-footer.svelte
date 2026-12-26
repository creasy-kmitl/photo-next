<script lang="ts">
	import { resolve } from '$app/paths';
	import Logo from '#lib/components/logo.svelte';
	import { m } from '#lib/paraglide/messages.js';

	let { user }: { user: { name: string } | null } = $props();

	const link = 'rounded-sm hover:text-foreground hover:underline underline-offset-4';
</script>

<footer class="border-t py-8 text-sm text-muted-foreground">
	<div class="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
		<div class="flex flex-col gap-3">
			<span class="text-foreground"><Logo class="h-7" /></span>
			<p>{m.footer()}</p>
		</div>
		<nav aria-label={m.footer_links()} class="flex flex-wrap gap-x-6 gap-y-3">
			<a href={resolve('/')} class={link}>{m.albums_title()}</a>
			{#if user}
				<a href={resolve('/account')} class={link}>{m.account_title()}</a>
			{:else}
				<a href={resolve('/login')} class={link}>{m.login_title()}</a>
			{/if}
			<a href="https://creasy.club" class={link}>creasy.club</a>
		</nav>
	</div>
	<p class="mt-8 text-xs">© {new Date().getFullYear()} Creasy</p>
</footer>
