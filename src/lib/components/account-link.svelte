<script lang="ts">
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
	import { loginPath } from '#lib/login-path.js';
	import { m } from '#lib/paraglide/messages.js';

	let { user }: { user: { name: string } | null } = $props();
</script>

{#if user}
	<Button href="/account" variant="outline" size="sm">
		<span class="max-w-40 truncate">{user.name || m.account_title()}</span>
	</Button>
{:else}
	<Button href={loginPath(page.url)} size="sm">{m.login_title()}</Button>
{/if}
