<script lang="ts">
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';

	let { user }: { user: { name: string } | null } = $props();

	const returnTo = $derived(encodeURIComponent(page.url.pathname + page.url.search));
</script>

{#if user}
	<Button href="/account" variant="outline" size="sm">
		<span class="max-w-40 truncate">{user.name || m.account_title()}</span>
	</Button>
{:else}
	<Button href="/login?returnTo={returnTo}" size="sm">{m.login_title()}</Button>
{/if}
