<script lang="ts">
	import BanIcon from '@lucide/svelte/icons/ban';
	import CheckIcon from '@lucide/svelte/icons/check';
	import XIcon from '@lucide/svelte/icons/x';
	import { createApi } from '#lib/api.js';
	import locking from '#lib/assets/locking.svg';
	import lockingStill from '#lib/assets/locking-still.svg';
	import promoting from '#lib/assets/promoting.svg';
	import promotingStill from '#lib/assets/promoting-still.svg';
	import refusing from '#lib/assets/refusing.svg';
	import refusingStill from '#lib/assets/refusing-still.svg';
	import unlocking from '#lib/assets/unlocking.svg';
	import unlockingStill from '#lib/assets/unlocking-still.svg';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { roleCan, roleName } from './roles';
	import type { Ask, Person } from './types';

	/** Asks before anything about a person changes. Make it anew each time. */
	type Props = {
		person: Person;
		ask: Ask;
		/** `ok` is false when someone else was faster. */
		ondone: (message: string, ok: boolean) => void;
		onclose: () => void;
	};
	let { person, ask, ondone, onclose }: Props = $props();
	const id = $props.id();

	const pictures = {
		role: { moving: promoting, still: promotingStill },
		suspend: { moving: locking, still: lockingStill },
		lift: { moving: unlocking, still: unlockingStill },
		refuse: { moving: refusing, still: refusingStill }
	};
	const words = $derived.by(() => {
		const name = person.name || m.person_no_name();
		switch (ask.kind) {
			case 'role': {
				const role = roleName[ask.to]();
				return {
					title: m.person_role_title({ name, role }),
					text: roleCan[ask.to](),
					button: m.person_role_button(),
					done: m.person_role_changed({ name, role })
				};
			}
			case 'suspend':
				return {
					title: m.person_suspend_title({ name }),
					text: m.person_suspend_what(),
					button: m.person_suspend(),
					done: m.person_suspend_done({ name })
				};
			case 'lift':
				return {
					title: m.person_lift_title({ name }),
					text: m.person_lift_what({ role: roleName[person.role]() }),
					button: m.person_lift(),
					done: m.person_lift_done({ name })
				};
			case 'refuse':
				return {
					title: m.person_refuse_title({ name }),
					text: m.person_refuse_what(),
					button: m.person_refuse(),
					done: m.person_refuse_done()
				};
		}
	});
	const needsReason = $derived(ask.kind === 'suspend' || ask.kind === 'refuse');

	let open = $state(true);
	let reason = $state('');
	let tried = $state(false);
	let busy = $state(false);
	let failed = $state(false);
	const missing = $derived(needsReason && tried && !reason.trim());

	function send() {
		const at = createApi(location.origin).internal.people({ person: person.id });
		const why = { reason: reason.trim() };
		switch (ask.kind) {
			case 'role':
				return at.role.put({ role: ask.to });
			case 'suspend':
				return at.suspension.put(why);
			case 'lift':
				return at.suspension.delete();
			case 'refuse':
				return at.appeal.refuse.post(why);
		}
	}
	async function confirm(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		failed = false;
		if (busy || (needsReason && !reason.trim())) return;
		busy = true;
		const status = await send().then(
			({ error }) => error?.status,
			() => 0
		);
		busy = false;
		// Not found: the person deleted the account. Forbidden: they have a higher role now.
		const old = status === 409 || status === 404 || status === 403;
		if (status !== undefined && !old) return void (failed = true);
		open = false;
		ondone(old ? m.person_changed() : words.done, !old);
	}
</script>

<Dialog.Root bind:open onOpenChangeComplete={(open) => !open && onclose()}>
	<Dialog.Content
		showCloseButton={false}
		class="max-h-dvh overflow-x-hidden overflow-y-auto sm:max-w-md"
	>
		<form novalidate onsubmit={confirm} class="contents">
			<DialogPicture picture={pictures[ask.kind]} />
			<Dialog.Header>
				<Dialog.Title class="wrap-anywhere">{words.title}</Dialog.Title>
				<Dialog.Description>{words.text}</Dialog.Description>
			</Dialog.Header>
			{#if needsReason}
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
			{/if}
			<div role="alert" class="text-sm text-destructive empty:hidden">
				{failed ? m.person_failed() : ''}
			</div>
			<div class="grid auto-cols-fr grid-flow-col gap-3">
				<Button variant="outline" onclick={() => (open = false)}>
					<XIcon data-icon="inline-start" />
					{m.cancel()}
				</Button>
				<Button type="submit" variant={needsReason ? 'destructive' : 'default'} disabled={busy}>
					{#if ask.kind === 'suspend'}<BanIcon data-icon="inline-start" />
					{:else if ask.kind === 'refuse'}<XIcon data-icon="inline-start" />
					{:else}<CheckIcon data-icon="inline-start" />{/if}
					{words.button}
				</Button>
			</div>
		</form>
	</Dialog.Content>
</Dialog.Root>
