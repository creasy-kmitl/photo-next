<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import { createApi } from '#lib/api.js';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import { showNumber } from '#lib/components/studio/format.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { mostAlbums as most } from '#lib/creator-request.js';
	import { m } from '#lib/paraglide/messages.js';
	import { readNumber } from '#lib/read-number.js';
	import type { Person } from './types';

	/** How many albums someone may have, with a place to change it. */
	type Props = {
		person: string;
		albums: NonNullable<Person['albums']>;
		ondone: (message: string, ok: boolean) => void;
	};
	let { person, albums, ondone }: Props = $props();
	const id = $props.id();

	let typed = $derived(String(albums.limit));
	let busy = $state(false);
	let failed = $state(false);
	const number = $derived(readNumber(typed, 0, most));
	const problem = $derived(
		number === undefined ? m.ask_albums_wrong({ from: 0, to: most }) : undefined
	);

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (busy || number === undefined || number === albums.limit) return;
		busy = true;
		failed = false;
		const { 'album-limit': limit } = createApi(location.origin).internal.people({ person });
		const status = await limit.put({ albums: number }).then(
			({ error }) => error?.status,
			() => 0
		);
		busy = false;
		// The person left or has a higher role now.
		const old = status === 409 || status === 404 || status === 403;
		if (status !== undefined && !old) return void (failed = true);
		ondone(old ? m.person_changed() : m.person_albums_saved(), !old);
	}
</script>

<form novalidate onsubmit={save} class="border-b pb-4">
	<Field.Field data-invalid={Boolean(problem)}>
		<div class="flex items-center justify-between gap-4">
			<div class="min-w-0">
				<Field.Label for={id}>{m.person_albums()}</Field.Label>
				<p class="text-sm text-muted-foreground">
					{m.albums_used({ made: showNumber(albums.made), limit: showNumber(albums.limit) })}
				</p>
			</div>
			{#if albums.canChange}
				<div class="flex shrink-0 gap-3">
					<Input
						{id}
						bind:value={typed}
						inputmode="numeric"
						maxlength={3}
						autocomplete="off"
						class="w-16 text-base tabular-nums md:text-sm"
						aria-invalid={Boolean(problem)}
					/>
					<Button
						type="submit"
						variant="outline"
						disabled={busy || number === undefined || number === albums.limit}
					>
						<ButtonIcon icon={CheckIcon} {busy} />
						{m.save()}
					</Button>
				</div>
			{/if}
		</div>
		{#if problem}<Field.Error>{problem}</Field.Error>{/if}
		{#if failed}<Field.Error>{m.person_failed()}</Field.Error>{/if}
	</Field.Field>
</form>
