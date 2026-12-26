<script lang="ts">
	import PlusIcon from '@lucide/svelte/icons/plus';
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
		/** Makes the section. Returns whether it worked. */
		oncreate: (name: string) => Promise<boolean>;
	};
	let { open = $bindable(), count, oncreate }: Props = $props();
	const id = $props.id();

	let name = $state('');
	let busy = $state(false);
	let failed = $state(false);

	async function create(event: SubmitEvent) {
		event.preventDefault();
		const wanted = name.trim();
		if (!wanted || busy) return;
		busy = true;
		failed = !(await oncreate(wanted));
		busy = false;
		if (failed) return;
		open = false;
		name = '';
	}
</script>

<Dialog.Root
	bind:open
	onOpenChange={() => {
		name = '';
		failed = false;
	}}
>
	<Dialog.Content>
		<form onsubmit={create} class="contents">
			<Dialog.Header>
				<Dialog.Title>{m.sections_new()}</Dialog.Title>
				<Dialog.Description>
					{m.sections_new_with({ count: showNumber(count) })}
				</Dialog.Description>
			</Dialog.Header>
			<Field.Field data-invalid={failed}>
				<Field.Label for="{id}-name">{m.sections_name()}</Field.Label>
				<Input
					id="{id}-name"
					bind:value={name}
					maxlength={120}
					autocomplete="off"
					aria-invalid={failed}
				/>
				{#if failed}<Field.Error>{m.photos_change_failed()}</Field.Error>{/if}
			</Field.Field>
			<Dialog.Footer>
				<Button type="submit" disabled={!name.trim() || busy}>
					<PlusIcon data-icon="inline-start" />
					{m.sections_add()}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
