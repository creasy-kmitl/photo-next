<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { createApi } from '#lib/api.js';
	import { m } from '#lib/paraglide/messages.js';
	import { UsernameDraft } from '#lib/username-draft.svelte.js';
	import EditDialog from './edit-dialog.svelte';
	import UsernameField from './username-field.svelte';

	/** `current`: '' when there is none yet. */
	let { current, onclose }: { current: string; onclose: () => void } = $props();

	const { profile } = createApi(location.origin).internal;
	const draft = new UsernameDraft(
		() => current,
		async (username) => {
			const { data, error } = await profile.username.get({ query: { username } });
			if (error) throw new Error('The username was not checked', { cause: error });
			return data.free;
		}
	);
	let tried = $state(false);

	async function save() {
		tried = true;
		if (!draft.value || draft.problem) return false;
		if (!draft.changed) return true;
		const { error } = await profile.patch({ username: draft.value });
		if (error?.status === 409) {
			draft.markTaken();
			return false;
		}
		if (error) throw new Error('The username was not saved', { cause: error });
		await invalidateAll();
		return true;
	}
</script>

<EditDialog title={m.username()} {save} {onclose}>
	<UsernameField {draft} {tried} />
</EditDialog>
