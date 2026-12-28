<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import TrashIcon from '@lucide/svelte/icons/trash';
	import XIcon from '@lucide/svelte/icons/x';
	import { createApi } from '#lib/api.js';
	import falling from '#lib/assets/label-falling.svg';
	import fallingStill from '#lib/assets/label-falling-still.svg';
	import labels from '#lib/assets/labels.svg';
	import labelsStill from '#lib/assets/labels-still.svg';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import { showNumber } from '#lib/components/studio/format.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { m } from '#lib/paraglide/messages.js';

	/** Adds a category or tag, or changes or deletes `label`. Make it anew each time. */
	type Props = {
		kind: 'categories' | 'tags';
		label?: { id: string; name: string; nameEn: string | null; albums: number };
		ondone: (message: string) => void;
		onclose: () => void;
	};
	let { kind, label, ondone, onclose }: Props = $props();
	const id = $props.id();

	const words = $derived(
		kind === 'categories'
			? {
					add: m.labels_category_add(),
					edit: m.labels_category_edit(),
					remove: m.labels_category_delete()
				}
			: { add: m.labels_tag_add(), edit: m.labels_tag_edit(), remove: m.labels_tag_delete() }
	);

	let open = $state(true);
	let removing = $state(false);
	// Only where the typing starts.
	// svelte-ignore state_referenced_locally
	let name = $state(label?.name ?? '');
	// svelte-ignore state_referenced_locally
	let nameEn = $state(label?.nameEn ?? '');
	let tried = $state(false);
	/** The name that someone else has. */
	let taken = $state<string>();
	let busy = $state(false);
	let failed = $state(false);
	const problem = $derived(
		tried && !name.trim()
			? m.labels_name_empty()
			: taken !== undefined && taken === name.trim()
				? m.labels_name_taken()
				: undefined
	);

	function send() {
		const list = createApi(location.origin).internal.labels({ kind });
		const values = { name: name.trim(), nameEn: nameEn.trim() || null };
		if (!label) return list.post(values);
		return removing ? list({ id: label.id }).delete() : list({ id: label.id }).put(values);
	}
	async function save(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		failed = false;
		if (busy || (!removing && !name.trim())) return;
		busy = true;
		const status = await send().then(
			({ error }) => error?.status,
			() => 0
		);
		busy = false;
		if (status === 409) return void (taken = name.trim());
		// Someone else deleted it, which is what was asked for here too.
		if (status !== undefined && !(removing && status === 404)) return void (failed = true);
		open = false;
		ondone(removing ? m.labels_deleted() : m.save_done());
	}
</script>

<Dialog.Root bind:open onOpenChangeComplete={(open) => !open && onclose()}>
	<Dialog.Content
		showCloseButton={false}
		class="max-h-dvh overflow-x-hidden overflow-y-auto sm:max-w-sm"
	>
		<form novalidate onsubmit={save} class="contents">
			<DialogPicture
				picture={removing
					? { moving: falling, still: fallingStill }
					: { moving: labels, still: labelsStill }}
				low
			/>
			<Dialog.Header>
				<Dialog.Title class="wrap-anywhere">
					{removing && label
						? m.labels_delete_title({ name: label.name })
						: label
							? words.edit
							: words.add}
				</Dialog.Title>
				{#if removing && label}
					<Dialog.Description>
						{label.albums
							? m.labels_delete_used({ count: label.albums, text: showNumber(label.albums) })
							: m.labels_delete_unused()}
					</Dialog.Description>
				{/if}
			</Dialog.Header>
			{#if !removing}
				<Field.Group>
					<Field.Field data-invalid={Boolean(problem)}>
						<Field.Label for="{id}-name">{m.labels_name()}</Field.Label>
						<Input
							id="{id}-name"
							bind:value={name}
							maxlength={60}
							autocomplete="off"
							class="text-base md:text-sm"
							aria-invalid={Boolean(problem)}
						/>
						{#if problem}<Field.Error>{problem}</Field.Error>{/if}
					</Field.Field>
					<Field.Field>
						<Field.Label for="{id}-en">{m.labels_name_en()}</Field.Label>
						<Input
							id="{id}-en"
							bind:value={nameEn}
							maxlength={60}
							autocomplete="off"
							class="text-base md:text-sm"
						/>
					</Field.Field>
				</Field.Group>
				{#if label}
					<Button variant="destructive" class="self-start" onclick={() => (removing = true)}>
						<TrashIcon data-icon="inline-start" />
						{words.remove}
					</Button>
				{/if}
			{/if}
			<div role="alert" class="text-sm text-destructive empty:hidden">
				{failed ? m.save_failed() : ''}
			</div>
			<div class="grid auto-cols-fr grid-flow-col gap-3">
				<Button
					variant="outline"
					onclick={() => {
						if (removing) removing = failed = false;
						else open = false;
					}}
				>
					<XIcon data-icon="inline-start" />
					{m.cancel()}
				</Button>
				<Button type="submit" variant={removing ? 'destructive' : 'default'} disabled={busy}>
					{#if removing}
						<ButtonIcon icon={TrashIcon} {busy} />
						{m.account_passkey_delete()}
					{:else}
						<ButtonIcon icon={CheckIcon} {busy} />
						{m.save()}
					{/if}
				</Button>
			</div>
		</form>
	</Dialog.Content>
</Dialog.Root>
