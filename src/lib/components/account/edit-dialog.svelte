<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import XIcon from '@lucide/svelte/icons/x';
	import type { Snippet } from 'svelte';
	import naming from '#lib/assets/naming.svg';
	import namingStill from '#lib/assets/naming-still.svg';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { m } from '#lib/paraglide/messages.js';

	/** A dialog with one field. `save` returns false to stay open, after showing why in the field. */
	type Props = {
		title: string;
		children: Snippet;
		save: () => Promise<boolean>;
		onclose: () => void;
	};
	let { title, children, save, onclose }: Props = $props();

	let open = $state(true);
	let saving = $state(false);
	let failed = $state(false);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (saving) return;
		saving = true;
		failed = false;
		try {
			if (await save()) open = false;
		} catch {
			failed = true;
		}
		saving = false;
	}
</script>

<Dialog.Root bind:open onOpenChangeComplete={(open) => !open && onclose()}>
	<Dialog.Content
		showCloseButton={false}
		class="max-h-dvh overflow-x-hidden overflow-y-auto sm:max-w-sm"
	>
		<DialogPicture picture={{ moving: naming, still: namingStill }} low />
		<Dialog.Header>
			<Dialog.Title>{title}</Dialog.Title>
		</Dialog.Header>
		<form novalidate onsubmit={submit} class="flex flex-col gap-6">
			{@render children()}
			<div role="alert" class="text-sm text-destructive empty:hidden">
				{failed ? m.save_failed() : ''}
			</div>
			<div class="grid auto-cols-fr grid-flow-col gap-3">
				<Button variant="outline" onclick={() => (open = false)}>
					<XIcon data-icon="inline-start" />
					{m.cancel()}
				</Button>
				<Button type="submit" disabled={saving}>
					<ButtonIcon icon={CheckIcon} busy={saving} />
					{m.save()}
				</Button>
			</div>
		</form>
	</Dialog.Content>
</Dialog.Root>
