<script lang="ts">
	import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
	import SendIcon from '@lucide/svelte/icons/send';
	import XIcon from '@lucide/svelte/icons/x';
	import { onMount } from 'svelte';
	import { createApi } from '#lib/api.js';
	import asking from '#lib/assets/asking.svg';
	import askingStill from '#lib/assets/asking-still.svg';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import RowSkeletons from '#lib/components/row-skeletons.svelte';
	import { showDay } from '#lib/components/studio-admin/dates.js';
	import { showNumber } from '#lib/components/studio/format.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { longestPurpose, longestTeam, mostAlbums } from '#lib/creator-request.js';
	import { m } from '#lib/paraglide/messages.js';
	import { readNumber } from '#lib/read-number.js';

	/** Asks to make albums, or to make more of them, and shows the answer. Make it anew each time. */
	let { onclose }: { onclose: () => void } = $props();
	const id = $props.id();

	const route = createApi(location.origin).internal['creator-request'];
	const read = () =>
		route.get().then(
			({ data }) => data,
			() => null
		);
	/** Undefined while it is on its way, null when it could not be read. */
	let mine = $state.raw<Awaited<ReturnType<typeof read>>>();

	let open = $state(true);
	let team = $state('');
	let purpose = $state('');
	let albums = $state('');
	let tried = $state(false);
	let busy = $state(false);
	let failed = $state(false);

	const last = $derived(mine?.last);
	const waiting = $derived(last?.status === 'open');
	/** They have to ask for more than they may have now. */
	const fewest = $derived((mine?.albums?.limit ?? 0) + 1);
	const canAsk = $derived(Boolean(mine?.mayAsk) && !waiting && fewest <= mostAlbums);
	const wanted = $derived(readNumber(albums, fewest, mostAlbums));
	const noTeam = $derived(tried && !team.trim());
	const noPurpose = $derived(tried && !purpose.trim());
	const wrongNumber = $derived(tried && wanted === undefined);

	async function load() {
		mine = undefined;
		mine = await read();
		team ||= mine?.last?.team ?? '';
		albums ||= String(fewest);
	}
	onMount(() => void load());

	async function send(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		failed = false;
		if (busy || !team.trim() || !purpose.trim() || wanted === undefined) return;
		busy = true;
		const status = await route.post({ team, purpose, albums: wanted }).then(
			({ error }) => error?.status,
			() => 0
		);
		// Conflict: one was sent already, in another tab. Then that one shows.
		if (status === undefined || status === 409) await load();
		else failed = true;
		busy = false;
	}
</script>

{#snippet sent(wish: { team: string; purpose: string; albums: number; at: string })}
	<div class="flex flex-col gap-1 text-sm wrap-anywhere">
		<p class="text-xs text-muted-foreground">{m.ask_mine({ date: showDay(wish.at) })}</p>
		<p class="font-medium">
			{wish.team} · {m.album_count({ count: wish.albums, text: showNumber(wish.albums) })}
		</p>
		<p class="whitespace-pre-line">{wish.purpose}</p>
	</div>
{/snippet}

{#snippet close()}
	<Button type="button" variant="outline" onclick={() => (open = false)}>
		<XIcon data-icon="inline-start" />
		{m.photo_close()}
	</Button>
{/snippet}

<Dialog.Root bind:open onOpenChangeComplete={(open) => !open && onclose()}>
	<Dialog.Content
		showCloseButton={false}
		class="max-h-dvh overflow-x-hidden overflow-y-auto sm:max-w-md"
	>
		<DialogPicture picture={{ moving: asking, still: askingStill }} low />
		<Dialog.Header>
			<Dialog.Title>
				{waiting ? m.ask_waiting() : mine?.albums ? m.ask_more_title() : m.ask_title()}
			</Dialog.Title>
			<Dialog.Description>
				{waiting
					? m.ask_waiting_hint()
					: mine?.albums
						? m.ask_more_about({
								made: showNumber(mine.albums.made),
								limit: showNumber(mine.albums.limit)
							})
						: m.ask_about()}
			</Dialog.Description>
		</Dialog.Header>
		{#if last?.status === 'rejected'}
			<section class="flex flex-col gap-1 rounded-2xl bg-muted p-4 text-sm wrap-anywhere">
				<h3 class="font-medium">{m.ask_refused()}</h3>
				<p class="whitespace-pre-line">{last.answer}</p>
			</section>
		{/if}
		{#if canAsk}
			<form novalidate onsubmit={send} class="contents">
				<Field.Field data-invalid={noTeam}>
					<Field.Label for="{id}-team">{m.ask_team()}</Field.Label>
					<!-- 16px on phones, or Safari zooms in. -->
					<Input
						id="{id}-team"
						bind:value={team}
						maxlength={longestTeam}
						placeholder={m.ask_team_example()}
						autocomplete="off"
						class="text-base md:text-sm"
						aria-invalid={noTeam}
					/>
					{#if noTeam}<Field.Error>{m.ask_team_empty()}</Field.Error>{/if}
				</Field.Field>
				<Field.Field data-invalid={noPurpose}>
					<Field.Label for="{id}-purpose">{m.ask_purpose()}</Field.Label>
					<Textarea
						id="{id}-purpose"
						bind:value={purpose}
						rows={3}
						maxlength={longestPurpose}
						class="text-base md:text-sm"
						aria-invalid={noPurpose}
					/>
					{#if noPurpose}<Field.Error>{m.ask_purpose_empty()}</Field.Error>{/if}
				</Field.Field>
				<Field.Field data-invalid={wrongNumber}>
					<Field.Label for="{id}-albums">{m.ask_albums()}</Field.Label>
					<Input
						id="{id}-albums"
						bind:value={albums}
						inputmode="numeric"
						maxlength={3}
						autocomplete="off"
						class="w-24 text-base tabular-nums md:text-sm"
						aria-invalid={wrongNumber}
					/>
					{#if wrongNumber}
						<Field.Error>{m.ask_albums_wrong({ from: fewest, to: mostAlbums })}</Field.Error>
					{/if}
				</Field.Field>
				<div role="alert" class="text-sm text-destructive empty:hidden">
					{failed ? m.ask_failed() : ''}
				</div>
				<div class="grid auto-cols-fr grid-flow-col gap-3">
					{@render close()}
					<Button type="submit" disabled={busy}>
						<ButtonIcon icon={SendIcon} {busy} />
						{m.ask_send()}
					</Button>
				</div>
			</form>
		{:else}
			{#if mine === undefined}
				<RowSkeletons count={2} />
			{:else if mine === null}
				<p role="alert" class="text-sm text-destructive">{m.person_failed()}</p>
			{:else if waiting && last}
				{@render sent(last)}
			{/if}
			<div class="grid auto-cols-fr grid-flow-col gap-3">
				{@render close()}
				{#if mine === null}
					<Button onclick={() => void load()}>
						<RotateCwIcon data-icon="inline-start" />
						{m.error_retry()}
					</Button>
				{/if}
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>
