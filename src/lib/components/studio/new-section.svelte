<script lang="ts">
	import PlusIcon from '@lucide/svelte/icons/plus';
	import sorting from '#lib/assets/sorting.svg';
	import sortingStill from '#lib/assets/sorting-still.svg';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { showNumber } from './format';

	type Props = {
		open: boolean;
		/** How many photos go into it. */
		count: number;
		oncreate: (name: string) => void;
	};
	let { open = $bindable(), count, oncreate }: Props = $props();
	const id = $props.id();

	let name = $state('');

	function create(event: SubmitEvent) {
		event.preventDefault();
		if (!name.trim()) return;
		oncreate(name.trim());
		open = false;
		name = '';
	}
</script>

<Dialog.Root bind:open onOpenChange={() => (name = '')}>
	<Dialog.Content class="max-h-dvh overflow-x-hidden overflow-y-auto">
		<form onsubmit={create} class="contents">
			<DialogPicture picture={{ moving: sorting, still: sortingStill }} low />
			<Dialog.Header>
				<Dialog.Title>{m.sections_new()}</Dialog.Title>
				<Dialog.Description>
					{m.sections_new_with({ count: showNumber(count) })}
				</Dialog.Description>
			</Dialog.Header>
			<Field.Field>
				<Field.Label for="{id}-name">{m.sections_name()}</Field.Label>
				<Input id="{id}-name" bind:value={name} maxlength={120} autocomplete="off" />
			</Field.Field>
			<Dialog.Footer>
				<Button type="submit" disabled={!name.trim()}>
					<PlusIcon data-icon="inline-start" />
					{m.sections_add()}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
