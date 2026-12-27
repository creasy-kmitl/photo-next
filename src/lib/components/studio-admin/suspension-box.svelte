<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import XIcon from '@lucide/svelte/icons/x';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { showDay } from './dates';
	import type { Ask, Person } from './types';

	/** Why someone is suspended, what they say about it, and the answer. */
	type Props = {
		suspension: NonNullable<Person['suspension']>;
		canAnswer: boolean;
		onask: (ask: Ask) => void;
	};
	let { suspension, canAnswer, onask }: Props = $props();
	const { appeal } = $derived(suspension);
	const date = $derived(showDay(suspension.at));
</script>

{#snippet words(title: string, text: string)}
	<h3 class="text-muted-foreground">{title}</h3>
	<p class="text-base wrap-anywhere whitespace-pre-line">{text}</p>
{/snippet}

<div class="flex flex-col gap-4 rounded-2xl border p-5 text-sm">
	<div>
		{@render words(
			suspension.by === null
				? m.person_suspended_at({ date })
				: m.person_suspended_by({ name: suspension.by || m.person_deleted(), date }),
			suspension.reason ?? m.suspended_no_reason()
		)}
	</div>
	{#if appeal}
		<div class="border-l-2 pl-4">
			{@render words(m.person_appeal_at({ date: showDay(appeal.at) }), appeal.message)}
		</div>
		{#if appeal.answeredAt}
			<div>
				{@render words(
					m.person_answered_by({ date: showDay(appeal.answeredAt) }),
					appeal.answer ?? ''
				)}
			</div>
		{/if}
	{/if}
	{#if canAnswer}
		<div class={['grid gap-3', appeal?.open ? 'grid-cols-2' : 'self-start']}>
			{#if appeal?.open}
				<Button variant="outline" onclick={() => onask({ kind: 'refuse' })}>
					<XIcon data-icon="inline-start" />
					{m.person_refuse()}
				</Button>
			{/if}
			<Button
				variant={appeal?.open ? 'default' : 'outline'}
				onclick={() => onask({ kind: 'lift' })}
			>
				<CheckIcon data-icon="inline-start" />
				{m.person_lift()}
			</Button>
		</div>
	{:else}
		<p class="text-muted-foreground">{m.person_higher()}</p>
	{/if}
</div>
