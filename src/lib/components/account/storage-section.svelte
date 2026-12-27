<script lang="ts">
	import creasy from '#lib/assets/creasy.svg';
	import StorageSpace from '#lib/components/storage-space.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { OwnStorage } from '#lib/server/storage/own.js';
	import type { ConnectProblem } from '#lib/server/storage/connect-creasy-file.js';
	import AccountRow from './account-row.svelte';

	type Props = { connection: OwnStorage | null; problem: ConnectProblem | null; locked: boolean };
	let { connection, problem, locked }: Props = $props();

	const active = $derived(connection?.status === 'active');
	const problems: Record<ConnectProblem, () => string> = {
		cancelled: m.storage_cancelled,
		'other-account': m.storage_other_account,
		failed: m.storage_failed
	};
</script>

{#if problem}
	<p role="alert" class="mb-4 text-sm text-destructive">{problems[problem]()}</p>
{/if}
<AccountRow label="Creasy File">
	{#if connection}
		{#if connection.accountName}<p class="truncate">{connection.accountName}</p>{/if}
		<p class={['text-sm', active ? 'text-muted-foreground' : 'text-destructive']}>
			{active ? m.storage_connected() : m.storage_broken()}
		</p>
	{:else}
		<p>{m.storage_none()}</p>
	{/if}
	{#snippet action()}
		{#if !active}
			<form method="POST" action="?/connect">
				<Button type="submit" variant="outline" size="sm" disabled={locked}>
					<img src={creasy} alt="" class="h-3 w-4.5" data-icon="inline-start" />
					{connection ? m.storage_reconnect() : m.storage_connect()}
				</Button>
			</form>
		{/if}
	{/snippet}
</AccountRow>
{#if connection}
	<AccountRow label={m.storage_space()}>
		<div class="mt-1 flex flex-col gap-2 text-sm">
			<StorageSpace space={connection} label={m.storage_space()} />
			{#if active && connection.used === null}
				<p class="text-muted-foreground">{m.storage_unknown()}</p>
			{/if}
		</div>
	</AccountRow>
{/if}
