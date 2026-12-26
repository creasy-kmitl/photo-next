<script lang="ts">
	import LogOutIcon from '@lucide/svelte/icons/log-out';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import TrashIcon from '@lucide/svelte/icons/trash';
	import { invalidateAll } from '$app/navigation';
	import { authClient } from '#lib/auth-client.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let failed = $state(false);
	let waiting = $state(false);

	const date = new Intl.DateTimeFormat(getLocale(), {
		dateStyle: 'medium',
		timeZone: 'Asia/Bangkok'
	});

	// The device shows this name when it asks which passkey to use.
	const passkeyName = $derived(data.account.email ?? (data.account.name || m.account_title()));

	async function run(change: () => Promise<{ error: unknown }>) {
		waiting = true;
		const { error } = await change();
		failed = Boolean(error);
		await invalidateAll();
		waiting = false;
	}
</script>

<svelte:head>
	<title>{m.account_title()} · CreasyPhoto NEXT</title>
</svelte:head>

<main class="mx-auto flex max-w-xl flex-col gap-6 px-5 py-10">
	<header class="flex items-start justify-between gap-4">
		<div class="flex min-w-0 flex-col gap-1">
			<h1 class="truncate text-2xl leading-snug font-semibold">
				{data.account.name || m.account_title()}
			</h1>
			<p class="truncate text-muted-foreground">
				{data.account.email ?? m.account_email_unverified()}
			</p>
		</div>
		<form method="POST" action="?/logout">
			<Button type="submit" variant="outline">
				<LogOutIcon data-icon="inline-start" />
				{m.account_logout()}
			</Button>
		</form>
	</header>

	{#if data.account.suspended}
		<p role="status" class="text-destructive">{m.account_suspended()}</p>
	{/if}

	<Card.Root>
		<Card.Header>
			<h2><Card.Title>{m.account_passkeys()}</Card.Title></h2>
			<Card.Description>{m.account_passkeys_description()}</Card.Description>
		</Card.Header>
		<Card.Content class="flex flex-col gap-3">
			{#each data.passkeys as passkey (passkey.id)}
				<div class="flex items-center justify-between gap-4">
					<span>{m.account_passkey_added({ date: date.format(passkey.createdAt) })}</span>
					<Button
						variant="ghost"
						size="sm"
						disabled={waiting}
						onclick={() => run(() => authClient.passkey.deletePasskey({ id: passkey.id }))}
					>
						<TrashIcon data-icon="inline-start" />
						{m.account_passkey_delete()}
					</Button>
				</div>
			{:else}
				<p class="text-muted-foreground">{m.account_passkeys_empty()}</p>
			{/each}
			<div role="alert" class="text-sm text-destructive empty:hidden">
				{failed ? m.account_passkey_failed() : ''}
			</div>
		</Card.Content>
		<Card.Footer>
			<Button
				disabled={waiting}
				onclick={() => run(() => authClient.passkey.addPasskey({ name: passkeyName }))}
			>
				<PlusIcon data-icon="inline-start" />
				{m.account_passkey_add()}
			</Button>
		</Card.Footer>
	</Card.Root>
</main>
