<script lang="ts">
	import SendIcon from '@lucide/svelte/icons/send';
	import { invalidateAll } from '$app/navigation';
	import { createApi } from '#lib/api.js';
	import unplugged from '#lib/assets/unplugged.svg';
	import unpluggedStill from '#lib/assets/unplugged-still.svg';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import MovingPicture from '#lib/components/moving-picture.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { Suspension } from '#lib/server/people.js';

	/** All that a suspended person sees: why, and a way to answer. */
	let { suspension }: { suspension: Suspension } = $props();
	const id = $props.id();
	const { appeal } = $derived(suspension);
	/** From that day on, the form is here again under the old answer. */
	const mayAppeal = $derived(!appeal || (appeal.nextAt && Date.parse(appeal.nextAt) <= Date.now()));

	const format = new Intl.DateTimeFormat(getLocale(), {
		dateStyle: 'medium',
		timeZone: 'Asia/Bangkok'
	});
	const date = (at: string) => format.format(new Date(at));

	let typed = $state('');
	let tried = $state(false);
	let busy = $state(false);
	let failed = $state(false);
	const problem = $derived(
		failed ? m.appeal_failed() : tried && !typed.trim() ? m.appeal_empty() : undefined
	);

	async function send(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		failed = false;
		if (!typed.trim() || busy) return;
		busy = true;
		const { error } = await createApi(location.origin)
			.internal.profile.appeal.post({ message: typed.trim() })
			.catch(() => ({ error: true }));
		await invalidateAll();
		busy = false;
		if (error) return void (failed = true);
		typed = '';
		tried = false;
	}
</script>

<div class="mx-auto flex w-full max-w-md flex-col gap-6">
	<MovingPicture
		picture={{ moving: unplugged, still: unpluggedStill }}
		class="mx-auto h-44 w-auto max-w-full"
	/>
	<div class="text-center">
		<h1 class="text-2xl font-semibold">{m.account_suspended()}</h1>
		<p class="mt-1 text-sm text-muted-foreground">
			{m.suspended_since({ date: date(suspension.at) })}
		</p>
	</div>
	<div class="rounded-2xl bg-muted p-5">
		<h2 class="text-sm text-muted-foreground">{m.suspended_reason()}</h2>
		<p class="wrap-anywhere whitespace-pre-line">
			{suspension.reason ?? m.suspended_no_reason()}
		</p>
	</div>
	<!-- Always here, because screen readers only announce what changes inside it. -->
	<div role="status" class="empty:hidden">
		{#if appeal}
			<div class="flex flex-col gap-4 rounded-2xl border p-5">
				<div>
					<h2 class="text-sm text-muted-foreground">{m.appeal_mine({ date: date(appeal.at) })}</h2>
					<p class="wrap-anywhere whitespace-pre-line">{appeal.message}</p>
				</div>
				{#if appeal.open}
					<p class="font-medium">{m.appeal_waiting()}</p>
				{:else if appeal.answeredAt}
					<div>
						<h2 class="text-sm text-muted-foreground">
							{m.appeal_refused({ date: date(appeal.answeredAt) })}
						</h2>
						<p class="wrap-anywhere whitespace-pre-line">{appeal.answer}</p>
					</div>
					{#if !mayAppeal && appeal.nextAt}
						<p class="font-medium">{m.appeal_next({ date: date(appeal.nextAt) })}</p>
					{/if}
				{/if}
			</div>
		{/if}
	</div>
	{#if mayAppeal}
		<form novalidate class="flex flex-col gap-4" onsubmit={send}>
			<Field.Field data-invalid={Boolean(problem)}>
				<Field.Label for={id}>{m.appeal_write()}</Field.Label>
				<Textarea
					{id}
					bind:value={typed}
					rows={4}
					maxlength={2000}
					class="text-base md:text-sm"
					aria-invalid={Boolean(problem)}
				/>
				{#if problem}<Field.Error>{problem}</Field.Error>{/if}
			</Field.Field>
			<Button type="submit" disabled={busy}>
				<ButtonIcon icon={SendIcon} {busy} />
				{m.appeal_send()}
			</Button>
		</form>
	{/if}
</div>
