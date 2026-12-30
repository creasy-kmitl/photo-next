<script lang="ts">
	import BanIcon from '@lucide/svelte/icons/ban';
	import PersonAvatar from '#lib/components/person-avatar.svelte';
	import { showNumber } from '#lib/components/studio/format.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import AlbumLimit from './album-limit.svelte';
	import AskDialog from './ask-dialog.svelte';
	import { showDay } from './dates';
	import HistoryEntries from './history-entries.svelte';
	import { roleCan, roleName } from './roles';
	import SuspensionBox from './suspension-box.svelte';
	import type { Ask, Person } from './types';

	type Props = { person: Person; ondone: (message: string, ok: boolean) => void };
	let { person, ondone }: Props = $props();

	const name = $derived(person.name || m.person_no_name());
	const facts = $derived([
		[m.account_email(), person.email ?? m.account_email_unverified()],
		[m.person_joined(), showDay(person.joinedAt)],
		...(person.photos ? [[m.person_photos(), showNumber(person.photos)]] : [])
	]);
	let ask = $state.raw<Ask>();
</script>

<div class="flex flex-col gap-8">
	<div class="flex items-center gap-4">
		<PersonAvatar {person} class="size-16 text-2xl" />
		<div class="min-w-0">
			<h1 class="text-xl font-semibold wrap-anywhere">
				{name}
				{#if person.isYou}
					<span class="font-normal text-muted-foreground">{m.person_you()}</span>
				{/if}
			</h1>
			{#if person.username}
				<p class="text-sm wrap-anywhere text-muted-foreground">@{person.username}</p>
			{/if}
		</div>
	</div>
	{#if person.suspension}
		<SuspensionBox
			suspension={person.suspension}
			canAnswer={person.canSuspend}
			onask={(next: Ask) => (ask = next)}
		/>
	{/if}
	<div class="flex items-center justify-between gap-4 border-y py-4">
		<div class="min-w-0">
			<h2 class="text-sm font-medium">{m.person_role()}</h2>
			<p class="text-sm text-muted-foreground">{roleCan[person.role]()}</p>
		</div>
		<!-- As wide with the menu as without. -->
		{#if person.roles.length}
			<Select.Root
				type="single"
				bind:value={
					() => person.role,
					(to) => {
						if (to !== person.role) ask = { kind: 'role', to };
					}
				}
			>
				<Select.Trigger size="sm" class="w-34 shrink-0" aria-label={m.person_role_of({ name })}>
					{roleName[person.role]()}
				</Select.Trigger>
				<Select.Content align="end" class="w-72 bg-popover">
					<Select.Group>
						{#each person.roles as role (role)}
							<Select.Item value={role} label={roleName[role]()}>
								<span class="flex flex-col">
									{roleName[role]()}
									<span class="text-xs whitespace-normal text-muted-foreground">
										{roleCan[role]()}
									</span>
								</span>
							</Select.Item>
						{/each}
					</Select.Group>
				</Select.Content>
			</Select.Root>
		{:else}
			<span class="inline-flex h-8 w-34 shrink-0 items-center px-3 text-sm text-muted-foreground">
				{roleName[person.role]()}
			</span>
		{/if}
	</div>
	{#if person.albums}
		<AlbumLimit person={person.id} albums={person.albums} {ondone} />
	{/if}
	<dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
		{#each facts as [label, value] (label)}
			<dt class="text-muted-foreground">{label}</dt>
			<dd class="wrap-anywhere">{value}</dd>
		{/each}
	</dl>
	<section>
		<h2 class="pb-3 text-sm font-medium">{m.studio_history()}</h2>
		<HistoryEntries entries={person.history} />
	</section>
	{#if person.canSuspend && !person.suspension}
		<Button variant="destructive" class="self-start" onclick={() => (ask = { kind: 'suspend' })}>
			<BanIcon data-icon="inline-start" />
			{m.person_suspend()}
		</Button>
	{/if}
</div>

{#if ask}
	<AskDialog {person} {ask} {ondone} onclose={() => (ask = undefined)} />
{/if}
