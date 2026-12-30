<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import XIcon from '@lucide/svelte/icons/x';
	import { resolve } from '$app/paths';
	import { createApi } from '#lib/api.js';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import PersonAvatar from '#lib/components/person-avatar.svelte';
	import { showNumber } from '#lib/components/studio/format.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { mostAlbums as most } from '#lib/creator-request.js';
	import { m } from '#lib/paraglide/messages.js';
	import { readNumber } from '#lib/read-number.js';
	import { showDay } from './dates';
	import RefuseRequest from './refuse-request.svelte';
	import type { CreatorRequest } from './types';

	/** What someone asks for, with the answer or a way to give one. */
	type Props = {
		request: CreatorRequest;
		/** `ok` is false when someone else was faster. */
		ondone: (message: string, ok: boolean) => void;
	};
	let { request, ondone }: Props = $props();
	const id = $props.id();

	const person = $derived(request.person);
	const name = $derived(person.name || m.person_no_name());
	const wanted = $derived(
		m.album_count({ count: request.albums, text: showNumber(request.albums) })
	);

	let typed = $derived(String(request.albums));
	let busy = $state(false);
	let failed = $state(false);
	let refusing = $state(false);
	const albums = $derived(readNumber(typed, 1, most));

	const route = () =>
		createApi(location.origin).internal['creator-requests']({ request: request.id });
	/** Whether it is over. Someone else may have answered, or the person left. */
	async function send(answer: () => Promise<{ error: { status: unknown } | null }>, done: string) {
		const status = await answer().then(
			({ error }) => error?.status,
			() => 0
		);
		const old = status === 409 || status === 404;
		if (status !== undefined && !old) return false;
		ondone(old ? m.person_changed() : done, !old);
		return true;
	}
	async function approve(event: SubmitEvent) {
		event.preventDefault();
		if (busy || albums === undefined) return;
		busy = true;
		failed = false;
		failed = !(await send(
			() => route().approve.post({ albums }),
			m.requests_approved_done({ name })
		));
		busy = false;
	}
</script>

<article class="flex flex-col gap-6">
	<div class="flex items-center gap-4">
		<PersonAvatar {person} class="size-14 text-xl" />
		<div class="min-w-0">
			<h1 class="text-lg font-semibold wrap-anywhere">
				<a
					href={resolve('/studio/(admin)/members/[[person]]', { person: person.id })}
					class="underline-offset-4 hover:underline"
				>
					{name}
				</a>
			</h1>
			{#if person.email}
				<p class="text-sm wrap-anywhere text-muted-foreground">{person.email}</p>
			{/if}
		</div>
	</div>
	<Badge variant="secondary" class="tabular-nums">
		{#if request.status !== 'open'}
			{wanted}
		{:else if person.role === 'user'}
			{m.requests_new({ albums: wanted })}
		{:else}
			{m.requests_more({ limit: showNumber(person.limit), albums: wanted })}
		{/if}
	</Badge>
	<div class="flex flex-col gap-1 wrap-anywhere">
		<p class="font-medium">{request.team}</p>
		<p class="whitespace-pre-line">{request.purpose}</p>
		<p class="text-xs text-muted-foreground">
			{m.ask_mine({ date: showDay(request.at) })}
			{#if person.role !== 'user'}
				· {m.albums_used({ made: showNumber(person.made), limit: showNumber(person.limit) })}
			{/if}
		</p>
	</div>
	{#if request.status === 'open'}
		<form novalidate onsubmit={approve} class="flex flex-col gap-3">
			<div class="flex flex-wrap items-end gap-3">
				<Field.Field class="w-28" data-invalid={albums === undefined}>
					<Field.Label for={id}>{m.requests_give()}</Field.Label>
					<Input
						{id}
						bind:value={typed}
						inputmode="numeric"
						maxlength={3}
						autocomplete="off"
						class="text-base tabular-nums md:text-sm"
						aria-invalid={albums === undefined}
					/>
				</Field.Field>
				<div class="grid auto-cols-fr grid-flow-col gap-3">
					<Button type="submit" disabled={busy || albums === undefined}>
						<ButtonIcon icon={CheckIcon} {busy} />
						{m.requests_approve()}
					</Button>
					<Button variant="outline" disabled={busy} onclick={() => (refusing = true)}>
						<XIcon data-icon="inline-start" />
						{m.requests_refuse()}
					</Button>
				</div>
			</div>
			{#if albums === undefined}
				<Field.Error>{m.ask_albums_wrong({ from: 1, to: most })}</Field.Error>
			{/if}
			<div role="alert" class="text-sm text-destructive empty:hidden">
				{failed ? m.person_failed() : ''}
			</div>
		</form>
	{:else if request.answeredAt}
		<div class="flex flex-col gap-1 border-t pt-4 text-sm wrap-anywhere">
			{#if request.answer}<p class="whitespace-pre-line">{request.answer}</p>{/if}
			<p class="text-xs text-muted-foreground">
				{m.requests_by({
					name: request.answeredBy || m.person_deleted(),
					date: showDay(request.answeredAt)
				})}
			</p>
		</div>
	{/if}
</article>

{#if refusing}
	<RefuseRequest
		{name}
		onrefuse={(reason: string) =>
			send(() => route().refuse.post({ reason }), m.person_refuse_done())}
		onclose={() => (refusing = false)}
	/>
{/if}
