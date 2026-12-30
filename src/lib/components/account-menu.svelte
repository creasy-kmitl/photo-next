<script lang="ts">
	import ImagesIcon from '@lucide/svelte/icons/images';
	import InboxIcon from '@lucide/svelte/icons/inbox';
	import LogOutIcon from '@lucide/svelte/icons/log-out';
	import UserRoundIcon from '@lucide/svelte/icons/user-round';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import PersonAvatar from '#lib/components/person-avatar.svelte';
	import RequestDialog from '#lib/components/request-dialog.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Spinner } from '#lib/components/ui/spinner/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { roleName } from '#lib/components/studio-admin/roles.js';
	import type { Me } from '#lib/me.js';
	import { m } from '#lib/paraglide/messages.js';

	let { user }: { user: Me } = $props();

	const role = $derived(user.role === 'user' ? undefined : roleName[user.role]());

	let asking = $state(false);
	let logOut: HTMLFormElement;
	let leaving = $state(false);
</script>

<!-- The browser can show this page again just as it was left. -->
<svelte:window onpageshow={() => (leaving = false)} />

<!-- Outside the menu, which is gone as soon as something in it is chosen. -->
<form
	bind:this={logOut}
	method="POST"
	action="/account?/logout"
	hidden
	onsubmit={() => (leaving = true)}
></form>
<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<!-- No border, so that the picture fills the button. -->
			<Button {...props} variant="ghost" size="icon" class="border-0" aria-busy={leaving}>
				{#if leaving}
					<Spinner class="size-5" role="presentation" aria-hidden="true" />
				{:else}
					<PersonAvatar person={user} class="size-full text-sm" />
				{/if}
				<span class="sr-only">{m.account_title()} {user.name}</span>
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<!-- A solid background, as in the language menu. -->
	<DropdownMenu.Content align="end" class="w-64 bg-popover">
		<div class="flex items-center gap-3 p-3">
			<PersonAvatar person={user} class="size-10" />
			<div class="flex min-w-0 flex-col items-start">
				<p class="w-full truncate text-sm font-medium">{user.name || m.account_title()}</p>
				{#if user.email}
					<p class="w-full truncate text-xs text-muted-foreground">{user.email}</p>
				{/if}
				{#if role}
					<Badge variant="secondary" class="mt-1.5">{role}</Badge>
				{/if}
			</div>
		</div>
		<DropdownMenu.Separator />
		{#if user.studio}
			<DropdownMenu.Item onSelect={() => goto(resolve('/studio/albums/[[album]]', {}))}>
				<ImagesIcon />
				{m.studio()}
			</DropdownMenu.Item>
		{/if}
		{#if user.mayAsk}
			<DropdownMenu.Item onSelect={() => (asking = true)}>
				<InboxIcon />
				{m.ask_title()}
			</DropdownMenu.Item>
		{/if}
		<DropdownMenu.Item onSelect={() => goto(resolve('/account/[[section]]', {}))}>
			<UserRoundIcon />
			{m.account_title()}
		</DropdownMenu.Item>
		<DropdownMenu.Item onSelect={() => logOut.requestSubmit()}>
			<LogOutIcon />
			{m.account_logout()}
		</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>

{#if asking}<RequestDialog onclose={() => (asking = false)} />{/if}
