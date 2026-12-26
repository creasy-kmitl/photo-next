<script lang="ts">
	import PlusIcon from '@lucide/svelte/icons/plus';
	import TrashIcon from '@lucide/svelte/icons/trash';
	import { invalidateAll } from '$app/navigation';
	import { authClient } from '#lib/auth-client.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { Me } from '#lib/me.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import AccountRow from './account-row.svelte';

	let { user, passkeys }: { user: Me; passkeys: { id: string; createdAt: Date }[] } = $props();
	let failed = $state(false);
	let waiting = $state(false);

	const date = new Intl.DateTimeFormat(getLocale(), {
		dateStyle: 'medium',
		timeZone: 'Asia/Bangkok'
	});

	// The device shows this name when it asks which passkey to use.
	const passkeyName = $derived(user.email ?? (user.name || m.account_title()));

	async function run(change: () => Promise<{ error: unknown }>) {
		waiting = true;
		const { error } = await change();
		failed = Boolean(error);
		await invalidateAll();
		waiting = false;
	}
</script>

<AccountRow label={m.account_email()}>
	<p class="wrap-anywhere">{user.email ?? m.account_email_unverified()}</p>
</AccountRow>
<AccountRow label={m.account_passkeys()}>
	<p>{m.account_passkeys_description()}</p>
	{#each passkeys as passkey (passkey.id)}
		<div class="mt-3 flex items-center justify-between gap-4">
			<span>{m.account_passkey_added({ date: date.format(passkey.createdAt) })}</span>
			<Button
				variant="outline"
				size="sm"
				disabled={waiting}
				onclick={() => run(() => authClient.passkey.deletePasskey({ id: passkey.id }))}
			>
				<TrashIcon data-icon="inline-start" />
				{m.account_passkey_delete()}
			</Button>
		</div>
	{/each}
	<div role="alert" class="mt-3 text-sm text-destructive empty:hidden">
		{failed ? m.account_passkey_failed() : ''}
	</div>
	<Button
		variant="outline"
		size="sm"
		class="mt-3"
		disabled={waiting}
		onclick={() => run(() => authClient.passkey.addPasskey({ name: passkeyName }))}
	>
		<PlusIcon data-icon="inline-start" />
		{m.account_passkey_add()}
	</Button>
</AccountRow>
