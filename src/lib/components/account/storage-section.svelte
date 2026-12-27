<script lang="ts">
	import creasy from '#lib/assets/creasy.svg';
	import nextcloud from '#lib/assets/nextcloud.svg';
	import { connectProblemText } from '#lib/connect-problems.js';
	import StorageSpace from '#lib/components/storage-space.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { OwnStorage } from '#lib/server/storage/own.js';
	import type { ConnectProblem } from '#lib/server/storage/connect-creasy-file.js';

	type Props = { connection: OwnStorage | null; problem: ConnectProblem | null };
	let { connection, problem }: Props = $props();

	const active = $derived(connection?.status === 'active');
</script>

{#if problem}
	<p role="alert" class="mb-4 text-sm text-destructive">{connectProblemText[problem]()}</p>
{/if}
<!-- Each place has its own account and its own space, so they are never added up. -->
<ul class="flex flex-col gap-4">
	<li class="flex flex-col gap-4 rounded-xl border p-4">
		<div class="flex items-center gap-4">
			<img src={creasy} alt="" class="h-6 w-9 shrink-0" />
			<div class="flex min-w-0 flex-1 flex-col gap-0.5">
				<h3 class="font-medium">Creasy File</h3>
				{#if connection?.accountName}
					<p class="truncate text-sm text-muted-foreground">{connection.accountName}</p>
				{/if}
				<p
					class={['text-sm', connection && !active ? 'text-destructive' : 'text-muted-foreground']}
				>
					{#if connection}{active ? m.storage_connected() : m.storage_broken()}
					{:else}{m.storage_none()}{/if}
				</p>
			</div>
			{#if !active}
				<form method="POST" action="?/connect">
					<Button type="submit" variant="outline" size="sm">
						<img src={creasy} alt="" class="h-3 w-4.5" data-icon="inline-start" />
						{connection ? m.storage_reconnect() : m.storage_connect()}
					</Button>
				</form>
			{/if}
		</div>
		{#if connection}
			<div class="flex flex-col gap-2 text-sm">
				<StorageSpace space={connection} label={m.storage_space()} />
				{#if active && connection.used === null}
					<p class="text-muted-foreground">{m.storage_unknown()}</p>
				{/if}
			</div>
		{/if}
	</li>
	<li class="flex items-center gap-4 rounded-xl border p-4 text-muted-foreground">
		<img src={nextcloud} alt="" class="h-6 w-9 shrink-0 opacity-50 grayscale" />
		<div class="flex min-w-0 flex-1 flex-col gap-0.5">
			<h3 class="font-medium">Nextcloud</h3>
			<p class="text-sm">{m.storage_soon()}</p>
		</div>
	</li>
</ul>
