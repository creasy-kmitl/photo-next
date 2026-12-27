<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import { showDay } from './dates';
	import { roleName } from './roles';
	import type { Entry } from './types';

	/** `named`: also says who it happened to. */
	let { entries, named = false }: { entries: Entry[]; named?: boolean } = $props();

	const what = ({ kind, from, to }: Entry) =>
		kind === 'role' && from && to
			? m.history_role({ from: roleName[from](), to: roleName[to]() })
			: kind === 'suspended'
				? m.history_suspended()
				: kind === 'lifted'
					? m.history_lifted()
					: m.history_refused();
</script>

<ul>
	{#each entries as entry (entry.id)}
		<li class="flex flex-col gap-0.5 border-t py-3 text-sm last:border-b">
			<p class="flex flex-wrap justify-between gap-x-4">
				<span class="wrap-anywhere">
					{#if named}
						{#if entry.person.name}
							<a
								href={resolve('/studio/(admin)/members/[[person]]', { person: entry.person.id })}
								class="rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
							>
								{entry.person.name}
							</a>
						{:else}
							<span class="text-muted-foreground">{m.person_deleted()}</span>
						{/if}
						·
					{/if}
					{what(entry)}
				</span>
				<span class="text-muted-foreground">{showDay(entry.at)}</span>
			</p>
			{#if entry.by !== null || entry.reason}
				<p class="wrap-anywhere text-muted-foreground">
					{[
						entry.by !== null && m.history_by({ name: entry.by || m.person_deleted() }),
						entry.reason
					]
						.filter(Boolean)
						.join(' · ')}
				</p>
			{/if}
		</li>
	{:else}
		<li class="border-y py-4 text-sm text-muted-foreground">{m.history_none()}</li>
	{/each}
</ul>
