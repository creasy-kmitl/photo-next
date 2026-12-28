<script lang="ts">
	import ImageUpIcon from '@lucide/svelte/icons/image-up';
	import TrashIcon from '@lucide/svelte/icons/trash';
	import { invalidateAll } from '$app/navigation';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import PersonAvatar from '#lib/components/person-avatar.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import type { Me } from '#lib/me.js';
	import { m } from '#lib/paraglide/messages.js';
	import PictureDialog from './picture-dialog.svelte';

	let { user }: { user: Me } = $props();

	// The iPhone turns its own HEIC photos into JPEG when a page asks for these.
	const types = ['image/jpeg', 'image/png', 'image/webp'];
	let input = $state<HTMLInputElement>();
	let file = $state<File>();
	let removing = $state(false);
	let problem = $state<string>();

	function choose(event: Event & { currentTarget: HTMLInputElement }) {
		const [chosen] = event.currentTarget.files ?? [];
		// So that choosing the same file again counts as a change.
		event.currentTarget.value = '';
		if (!chosen) return;
		if (types.includes(chosen.type)) {
			problem = undefined;
			file = chosen;
		} else {
			problem = m.picture_unreadable();
		}
	}

	async function change(init: RequestInit) {
		try {
			const { ok } = await fetch('/api/internal/profile/picture', init);
			if (ok) await invalidateAll();
			return ok;
		} catch {
			return false;
		}
	}

	async function remove() {
		removing = true;
		problem = (await change({ method: 'DELETE' })) ? undefined : m.save_failed();
		removing = false;
	}
</script>

<div class="flex items-center gap-5">
	<PersonAvatar person={user} class="size-20 text-3xl" />
	<div class="flex min-w-0 flex-col gap-2">
		<h3 class="sr-only">{m.profile_picture()}</h3>
		<input bind:this={input} type="file" accept={types.join(',')} hidden onchange={choose} />
		<div class="grid auto-cols-fr grid-flow-col gap-3 self-start">
			<Button variant="outline" disabled={removing} onclick={() => input?.click()}>
				<ImageUpIcon data-icon="inline-start" />
				{user.avatarUrl ? m.picture_change() : m.picture_add()}
			</Button>
			{#if user.avatarUrl}
				<Button variant="outline" disabled={removing} onclick={remove}>
					<ButtonIcon icon={TrashIcon} busy={removing} />
					{m.picture_remove()}
				</Button>
			{/if}
		</div>
		{#if problem}<Field.Error>{problem}</Field.Error>{/if}
	</div>
</div>

<PictureDialog
	bind:file
	onsave={(picture: Blob) => change({ method: 'PUT', body: picture })}
	onunreadable={() => (problem = m.picture_unreadable())}
/>
