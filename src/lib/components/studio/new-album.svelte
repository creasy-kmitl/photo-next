<script lang="ts">
	import HardDriveIcon from '@lucide/svelte/icons/hard-drive';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import creasy from '#lib/assets/creasy.svg';
	import nextcloud from '#lib/assets/nextcloud.svg';
	import { connectProblemText } from '#lib/connect-problems.js';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as RadioGroup from '#lib/components/ui/radio-group/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ConnectProblem } from '#lib/server/storage/connect-creasy-file.js';
	import type { StorageChoice } from '#lib/server/storage/connection.js';
	import type { OwnStorage } from '#lib/server/storage/own.js';
	import { showSize } from './format';

	type Props = {
		/** Null when it is not connected, and false when this server cannot connect it. */
		creasyFile: OwnStorage | null | false;
		/** People come back from connecting it, and had chosen it before. */
		chosen: boolean;
		problem: ConnectProblem | null;
		creating: boolean;
		oncreate: (storage: StorageChoice) => void;
	};
	let { creasyFile, chosen, problem, creating, oncreate }: Props = $props();

	let choice = $state(untrack(() => (chosen ? 'creasy-file' : '')));
	const connected = $derived(creasyFile && creasyFile.status === 'active');

	const space = $derived.by(() => {
		if (!creasyFile || creasyFile.used === null || creasyFile.total === null) return;
		const { used, total } = creasyFile;
		return m.storage_left({ free: showSize(Math.max(0, total - used)), total: showSize(total) });
	});
</script>

<div class="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
	<div class="mx-auto flex w-full max-w-md flex-col gap-6 pt-4 md:pt-[10vh]">
		<Field.Set>
			<Field.Legend>{m.new_album_storage()}</Field.Legend>
			<Field.Description>{m.new_album_storage_why()}</Field.Description>
			<RadioGroup.Root bind:value={choice} disabled={creating} aria-label={m.new_album_storage()}>
				{#if creasyFile !== false}
					<Field.Label for="storage-creasy-file">
						<Field.Field orientation="horizontal">
							<img src={creasy} alt="" class="h-6 w-9 shrink-0" />
							<Field.Content class="min-w-0">
								<Field.Title>
									Creasy File
									<Badge>{m.storage_recommended()}</Badge>
								</Field.Title>
								{#if creasyFile && connected}
									<Field.Description class="wrap-anywhere">
										{creasyFile.accountName ?? m.storage_connected()}
									</Field.Description>
									{#if space}<Field.Description>{space}</Field.Description>{/if}
								{:else}
									<Field.Description>
										{creasyFile ? m.storage_broken_short() : m.storage_not_connected()}
									</Field.Description>
								{/if}
							</Field.Content>
							<RadioGroup.Item value="creasy-file" id="storage-creasy-file" />
						</Field.Field>
					</Field.Label>
				{:else}
					<Field.Label for="storage-local">
						<Field.Field orientation="horizontal">
							<HardDriveIcon class="h-6 w-9 shrink-0" />
							<Field.Content class="min-w-0">
								<Field.Title>{m.storage_stand_in()}</Field.Title>
								<Field.Description>{m.storage_stand_in_why()}</Field.Description>
							</Field.Content>
							<RadioGroup.Item value="local" id="storage-local" />
						</Field.Field>
					</Field.Label>
				{/if}
				<Field.Label for="storage-nextcloud" class="cursor-not-allowed text-muted-foreground">
					<Field.Field orientation="horizontal" data-disabled="true">
						<img src={nextcloud} alt="" class="h-6 w-9 shrink-0 opacity-50 grayscale" />
						<Field.Content class="min-w-0">
							<Field.Title>Nextcloud</Field.Title>
							<Field.Description>{m.storage_soon()}</Field.Description>
						</Field.Content>
						<RadioGroup.Item value="nextcloud" id="storage-nextcloud" disabled />
					</Field.Field>
				</Field.Label>
			</RadioGroup.Root>
			{#if problem}<Field.Error>{connectProblemText[problem]()}</Field.Error>{/if}
		</Field.Set>
		{#if choice === 'creasy-file' && !connected}
			<form
				method="POST"
				action="{resolve('/account/[[section]]', { section: 'storage' })}?/connect"
				class="grid"
			>
				<input type="hidden" name="from" value="new-album" />
				<Button type="submit" size="lg">
					<img src={creasy} alt="" class="h-4 w-6" data-icon="inline-start" />
					{creasyFile ? m.storage_reconnect() : m.storage_connect()}
				</Button>
			</form>
		{:else}
			<Button
				size="lg"
				disabled={!choice || creating}
				onclick={() => oncreate(choice as StorageChoice)}
			>
				<ButtonIcon icon={PlusIcon} busy={creating} />
				{m.new_album_create()}
			</Button>
		{/if}
	</div>
</div>
