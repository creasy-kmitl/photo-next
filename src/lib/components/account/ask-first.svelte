<script lang="ts">
	import XIcon from '@lucide/svelte/icons/x';
	import type { Component } from 'svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';

	/** A button that asks before it takes something away. */
	type Props = {
		button: string;
		/** For screen readers, when several buttons say the same. */
		about?: string;
		icon: Component;
		disabled?: boolean;
		/** The id of a text that says why it is disabled. */
		reason?: string;
		class?: string;
		picture: { moving: string; still: string };
		title: string;
		text: string;
		problem: string;
		/** The form action that does it, with what it needs to know. */
		action?: string;
		fields?: Record<string, string>;
		/** Does it without a form action. False when it did not work. */
		run?: () => Promise<boolean>;
	};
	let {
		button,
		about,
		icon: Icon,
		disabled,
		reason,
		class: className,
		picture,
		title,
		text,
		problem,
		action,
		fields = {},
		run
	}: Props = $props();

	let open = $state(false);
	let busy = $state(false);
	let failed = $state(false);

	function finish(ok: boolean) {
		busy = false;
		failed = !ok;
		if (ok) open = false;
	}
	const submit: SubmitFunction = ({ cancel }) => {
		busy = true;
		failed = false;
		if (run) {
			cancel();
			void run().then(finish, () => finish(false));
			return;
		}
		return async ({ result, update }) => {
			// An error would replace the whole page. The text in the dialog is enough.
			if (result.type !== 'error') await update();
			finish(result.type !== 'failure' && result.type !== 'error');
		};
	};
</script>

<AlertDialog.Root
	bind:open={() => open, (now) => !busy && (open = now)}
	onOpenChange={() => (failed = false)}
>
	<AlertDialog.Trigger {disabled}>
		{#snippet child({ props })}
			<Button {...props} variant="outline" size="sm" class={className} aria-describedby={reason}>
				<Icon data-icon="inline-start" />
				{button}
				{#if about}<span class="sr-only">{about}</span>{/if}
			</Button>
		{/snippet}
	</AlertDialog.Trigger>
	<AlertDialog.Content class="max-h-dvh overflow-x-hidden overflow-y-auto">
		<form method="POST" {action} class="contents" {@attach enhance(submit)}>
			{#each Object.entries(fields) as [name, value] (name)}
				<input type="hidden" {name} {value} />
			{/each}
			<DialogPicture {picture} />
			<AlertDialog.Header>
				<AlertDialog.Title class="wrap-anywhere">{title}</AlertDialog.Title>
				<AlertDialog.Description>{text}</AlertDialog.Description>
			</AlertDialog.Header>
			<div role="alert" class="text-sm text-destructive empty:hidden">{failed ? problem : ''}</div>
			<AlertDialog.Footer class="sm:grid sm:grid-cols-2 sm:gap-3">
				<AlertDialog.Cancel type="button" disabled={busy}>
					<XIcon data-icon="inline-start" />
					{m.cancel()}
				</AlertDialog.Cancel>
				<Button type="submit" variant="destructive" disabled={busy}>
					<ButtonIcon icon={Icon} {busy} />
					{button}
				</Button>
			</AlertDialog.Footer>
		</form>
	</AlertDialog.Content>
</AlertDialog.Root>
