<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import example from '#lib/assets/credit-example.jpg';
	import PersonAvatar from '#lib/components/person-avatar.svelte';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import type { Me } from '#lib/me.js';
	import { m } from '#lib/paraglide/messages.js';

	/** Whether photos show who took them, with a picture of what that looks like. */
	let { user, shown }: { user: Me; shown: boolean } = $props();
	const id = $props.id();

	let checked = $derived(shown);
	let failed = $state(false);

	async function save(next: boolean) {
		checked = next;
		failed = false;
		const saved = await fetch('/api/internal/profile', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ showCredit: next })
		}).then(
			({ ok }) => ok,
			() => false
		);
		// Someone may have pressed it again in the meantime.
		if (checked !== next) return;
		if (saved) await invalidateAll();
		else {
			checked = !next;
			failed = true;
		}
	}
</script>

<div class="border-b py-4">
	<div class="flex items-center gap-4">
		<label for={id} class="flex min-w-0 flex-1 flex-col gap-0.5">
			<span class="text-sm text-muted-foreground">{m.credit_label()}</span>
			{checked ? m.credit_on() : m.credit_off()}
		</label>
		<Switch {id} bind:checked={() => checked, (next) => void save(next)} />
	</div>
	{#if failed}<Field.Error class="mt-2">{m.save_failed()}</Field.Error>{/if}
	<div class="relative mt-4 aspect-3/2 w-64 max-w-full overflow-hidden rounded-album">
		<img src={example} alt="" class="size-full object-cover" />
		{#if checked}
			<div
				class="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-linear-to-t from-black/70 p-3 pt-8 text-white"
			>
				<PersonAvatar person={user} class="size-8 text-sm text-foreground" />
				<span class="min-w-0 text-xs">
					{m.credit_by()}
					<b class="block truncate text-sm font-medium">{user.name}</b>
				</span>
			</div>
		{/if}
	</div>
</div>
