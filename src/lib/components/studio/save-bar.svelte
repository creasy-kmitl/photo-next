<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import Undo2Icon from '@lucide/svelte/icons/undo-2';
	import XIcon from '@lucide/svelte/icons/x';
	import { beforeNavigate, goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import leavingPicture from '#lib/assets/leaving.svg';
	import leavingStill from '#lib/assets/leaving-still.svg';
	import undoingPicture from '#lib/assets/undoing.svg';
	import undoingStill from '#lib/assets/undoing-still.svg';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { AlbumDraft } from './album-draft.svelte';

	/** Make a new one for every album. */
	type Props = {
		draft: AlbumDraft;
		/** Shows the field that has to be corrected first. */
		onproblem: (field: 'name' | 'slug') => void;
	};
	let { draft, onproblem }: Props = $props();

	let undoing = $state(false);
	/** Set while people are asked what to do with their changes. Goes to where they wanted. */
	let leaving = $state.raw<() => void>();
	const status = $derived(
		draft.saving
			? m.save_running()
			: draft.failed
				? m.save_failed()
				: draft.changed
					? m.save_waiting()
					: m.save_done()
	);

	async function save(then?: () => void) {
		leaving = undefined;
		if (draft.problem) return onproblem(draft.problem);
		if (await draft.save()) then?.();
		// Only the server knew that someone else has the slug.
		else if (draft.problem) onproblem(draft.problem);
	}
	function leave() {
		const go = leaving;
		leaving = undefined;
		draft.reset();
		go?.();
	}

	/** Goes on when there is nothing to save, and asks first when there is. */
	export function whenSaved(go: () => void) {
		if (draft.changed) leaving = go;
		else go();
	}

	beforeNavigate((navigation) => {
		const { to, type, willUnload, cancel } = navigation;
		if (!draft.changed) return;
		const { id, slug } = draft.album;
		const album = to?.params?.album;
		// Another section, or a search in the list.
		if (!willUnload && to?.route.id === page.route.id && (album === id || album === slug)) return;
		cancel();
		// The browser asks by itself when the tab is closed or loaded again.
		if (type === 'leave' || !to) return;
		const toItsPage = to.route.id === '/album/[album]' && album === slug;
		leaving = () => {
			// Its address may be another one, now that it is saved.
			if (toItsPage) void goto(resolve('/album/[album]', { album: draft.album.slug }));
			else if (willUnload) location.href = to.url.href;
			else if (navigation.type === 'popstate') history.go(navigation.delta);
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- where they were going
			else void goto(to.url);
		};
	});
</script>

<!-- Always here, so that nothing moves when there is something to save. -->
<div
	data-bottom-bar
	class="box-content flex h-15 shrink-0 items-center gap-3 border-t bg-background px-4 pb-[env(safe-area-inset-bottom)]"
>
	<p
		role="status"
		class={[
			'min-w-0 flex-1 truncate text-sm max-sm:sr-only',
			draft.failed && !draft.saving ? 'text-destructive' : 'text-muted-foreground'
		]}
	>
		{status}
	</p>
	<div class="grid auto-cols-fr grid-flow-col gap-3 max-sm:flex-1">
		<Button
			variant="outline"
			class="bg-transparent"
			disabled={!draft.changed || draft.saving}
			onclick={() => (undoing = true)}
		>
			<Undo2Icon data-icon="inline-start" />
			{m.changes_undo()}
		</Button>
		<Button disabled={!draft.changed || draft.saving} onclick={() => void save()}>
			<CheckIcon data-icon="inline-start" />
			{m.changes_save()}
		</Button>
	</div>
</div>

<AlertDialog.Root bind:open={undoing}>
	<AlertDialog.Content class="max-h-dvh overflow-x-hidden overflow-y-auto">
		<DialogPicture picture={{ moving: undoingPicture, still: undoingStill }} />
		<AlertDialog.Header>
			<AlertDialog.Title>{m.changes_undo_title()}</AlertDialog.Title>
			<AlertDialog.Description>{m.changes_undo_what()}</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer class="sm:grid sm:grid-cols-2 sm:gap-3">
			<AlertDialog.Cancel>
				<XIcon data-icon="inline-start" />
				{m.changes_keep()}
			</AlertDialog.Cancel>
			<AlertDialog.Action
				variant="destructive"
				onclick={() => {
					undoing = false;
					draft.reset();
				}}
			>
				<Undo2Icon data-icon="inline-start" />
				{m.changes_undo()}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>

<AlertDialog.Root bind:open={() => Boolean(leaving), (open) => !open && (leaving = undefined)}>
	<AlertDialog.Content class="max-h-dvh overflow-x-hidden overflow-y-auto">
		<DialogPicture picture={{ moving: leavingPicture, still: leavingStill }} />
		<AlertDialog.Header>
			<AlertDialog.Title>{m.changes_leave_title()}</AlertDialog.Title>
			<AlertDialog.Description>{m.changes_leave_what()}</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer class="sm:grid sm:grid-cols-3 sm:gap-3">
			<AlertDialog.Cancel>
				<XIcon data-icon="inline-start" />
				{m.changes_keep()}
			</AlertDialog.Cancel>
			<AlertDialog.Action variant="destructive" onclick={leave}>
				<Undo2Icon data-icon="inline-start" />
				{m.changes_leave()}
			</AlertDialog.Action>
			<AlertDialog.Action onclick={() => void save(leaving)}>
				<ButtonIcon icon={CheckIcon} busy={draft.saving} />
				{m.save()}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
