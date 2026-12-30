<script lang="ts">
	import XIcon from '@lucide/svelte/icons/x';
	import refusing from '#lib/assets/refusing.svg';
	import refusingStill from '#lib/assets/refusing-still.svg';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { m } from '#lib/paraglide/messages.js';

	/** Asks why a request is refused. Make it anew each time. */
	type Props = {
		name: string;
		/** Whether it is over, also when someone else was faster. */
		onrefuse: (reason: string) => Promise<boolean>;
		onclose: () => void;
	};
	let { name, onrefuse, onclose }: Props = $props();
	const id = $props.id();

	let open = $state(true);
	let reason = $state('');
	let tried = $state(false);
	let busy = $state(false);
	let failed = $state(false);
	const missing = $derived(tried && !reason.trim());

	async function refuse(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		failed = false;
		if (busy || !reason.trim()) return;
		busy = true;
		const over = await onrefuse(reason.trim());
		busy = false;
		if (over) open = false;
		else failed = true;
	}
</script>

<Dialog.Root bind:open onOpenChangeComplete={(open) => !open && onclose()}>
	<Dialog.Content
		showCloseButton={false}
		class="max-h-dvh overflow-x-hidden overflow-y-auto sm:max-w-md"
	>
		<form novalidate onsubmit={refuse} class="contents">
			<DialogPicture picture={{ moving: refusing, still: refusingStill }} />
			<Dialog.Header>
				<Dialog.Title class="wrap-anywhere">{m.requests_refuse_title({ name })}</Dialog.Title>
				<Dialog.Description>{m.requests_refuse_what()}</Dialog.Description>
			</Dialog.Header>
			<Field.Field data-invalid={missing}>
				<Field.Label for={id}>{m.person_reason()}</Field.Label>
				<Textarea
					{id}
					bind:value={reason}
					rows={3}
					maxlength={500}
					class="text-base md:text-sm"
					aria-invalid={missing}
				/>
				{#if missing}<Field.Error>{m.person_reason_empty()}</Field.Error>{/if}
			</Field.Field>
			<div role="alert" class="text-sm text-destructive empty:hidden">
				{failed ? m.person_failed() : ''}
			</div>
			<div class="grid auto-cols-fr grid-flow-col gap-3">
				<Button variant="outline" onclick={() => (open = false)}>
					<XIcon data-icon="inline-start" />
					{m.cancel()}
				</Button>
				<Button type="submit" variant="destructive" disabled={busy}>
					<ButtonIcon icon={XIcon} {busy} />
					{m.requests_refuse()}
				</Button>
			</div>
		</form>
	</Dialog.Content>
</Dialog.Root>
