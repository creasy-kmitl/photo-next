<script lang="ts">
	import UnlinkIcon from '@lucide/svelte/icons/unlink';
	import { resolve } from '$app/paths';
	import creasy from '#lib/assets/creasy.svg';
	import disconnecting from '#lib/assets/disconnecting.svg';
	import disconnectingStill from '#lib/assets/disconnecting-still.svg';
	import nextcloud from '#lib/assets/nextcloud.svg';
	import { connectProblemText } from '#lib/connect-problems.js';
	import StorageSpace from '#lib/components/storage-space.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { OwnStorage } from '#lib/server/storage/own.js';
	import type { ConnectProblem } from '#lib/server/storage/connect-creasy-file.js';
	import AskFirst from './ask-first.svelte';

	type Props = {
		connection: OwnStorage | null;
		problem: ConnectProblem | null;
		/** Whether this person can open the studio, to delete the albums that are in the way. */
		studio: boolean;
	};
	let { connection, problem, studio }: Props = $props();
	const id = $props.id();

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
			<div class="flex flex-wrap items-center gap-x-4 gap-y-3 border-t pt-4">
				<p id="{id}-reason" class="min-w-48 flex-1 text-sm text-muted-foreground">
					{#if connection.albums}
						{m.storage_in_use({ count: connection.albums })}
						{#if studio}
							<a
								href={resolve('/studio/albums/[[album]]', {})}
								class="rounded-sm text-foreground underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
							>
								{m.storage_in_use_open()}
							</a>
						{/if}
					{:else if connection.inUse}{m.storage_in_use_photos()}
					{:else}{m.storage_unused()}{/if}
				</p>
				<AskFirst
					button={m.storage_disconnect()}
					icon={UnlinkIcon}
					disabled={connection.inUse}
					reason="{id}-reason"
					picture={{ moving: disconnecting, still: disconnectingStill }}
					title={m.storage_disconnect_title({ name: 'Creasy File' })}
					text={m.storage_disconnect_what()}
					problem={m.storage_disconnect_failed()}
					action="?/disconnect"
				/>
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
