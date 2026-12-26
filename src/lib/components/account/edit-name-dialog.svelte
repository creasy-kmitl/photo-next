<script lang="ts">
	import { untrack } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { createApi } from '#lib/api.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { longestName } from '#lib/username.js';
	import EditDialog from './edit-dialog.svelte';

	let { current, onclose }: { current: string; onclose: () => void } = $props();

	let name = $state(untrack(() => current));
	let tried = $state(false);
	const missing = $derived(tried && !name.trim());

	async function save() {
		tried = true;
		if (!name.trim()) return false;
		const { error } = await createApi(location.origin).internal.profile.patch({ name });
		if (error) throw new Error('The name was not saved', { cause: error });
		await invalidateAll();
		return true;
	}
</script>

<EditDialog title={m.profile_name()} {save} {onclose}>
	<Field.Field data-invalid={missing}>
		<Field.Label for="name" class="sr-only">{m.profile_name()}</Field.Label>
		<Input
			id="name"
			bind:value={name}
			maxlength={longestName}
			autocomplete="name"
			aria-invalid={missing}
			aria-describedby={missing ? 'name-error' : undefined}
		/>
		{#if missing}<Field.Error id="name-error">{m.profile_name_empty()}</Field.Error>{/if}
	</Field.Field>
</EditDialog>
