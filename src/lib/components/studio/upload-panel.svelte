<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import ChevronUpIcon from '@lucide/svelte/icons/chevron-up';
	import CopyIcon from '@lucide/svelte/icons/copy';
	import FileXIcon from '@lucide/svelte/icons/file-x';
	import ImageUpIcon from '@lucide/svelte/icons/image-up';
	import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
	import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
	import XIcon from '@lucide/svelte/icons/x';
	import overfull from '#lib/assets/overfull.svg';
	import overfullStill from '#lib/assets/overfull-still.svg';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Progress } from '#lib/components/ui/progress/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { largest } from '#lib/photo-type.js';
	import { mostAtOnce, uploads, type Upload, type UploadProblem } from '#lib/uploads.svelte.js';
	import { showSize } from './format';

	const skipped = $derived(uploads.items.filter(({ problem }) => problem === 'type').length);
	const total = $derived(uploads.items.length - skipped);
	const done = $derived(uploads.count('done'));
	const same = $derived(uploads.count('same'));
	const failed = $derived(uploads.count('failed') - skipped);
	const canRetry = $derived(uploads.items.some((item) => item.canRetry));
	const albums = $derived(new Set(uploads.items.map(({ target }) => target.album.name)));
	const title = $derived(
		uploads.busy
			? m.uploads_running({ done: done + same + failed, total })
			: m.uploads_done({ count: done })
	);
	const notes = $derived([
		...(failed ? [m.uploads_failed({ count: failed })] : []),
		...(albums.size === 1 ? [m.uploads_to({ album: [...albums][0] })] : []),
		...(same ? [m.uploads_same({ count: same })] : []),
		...(skipped ? [m.uploads_skipped({ count: skipped })] : [])
	]);

	// What still needs someone to look at it comes first.
	const order = { sending: 0, waiting: 1, failed: 2, same: 3, done: 4 };
	const rows = $derived(uploads.items.toSorted((a, b) => order[a.status] - order[b.status]));

	const problems: Record<UploadProblem, (item: Upload) => string> = {
		type: () => m.upload_type(),
		size: ({ file }) =>
			m.upload_size({
				most: /\.hei[cf]$/i.test(file.name) ? largest['image/heic'] : largest['image/jpeg']
			}),
		unreadable: () => m.upload_unreadable(),
		heic: () => m.upload_heic(),
		'heic-limit': () => m.upload_heic_limit(),
		network: () => m.upload_network(),
		storage: () => m.upload_storage(),
		disconnected: () => m.upload_disconnected(),
		full: () => m.upload_full(),
		login: () => m.upload_login(),
		'album-gone': () => m.upload_album_gone(),
		'section-gone': () => m.upload_section_gone(),
		elsewhere: () => m.upload_elsewhere(),
		failed: () => m.upload_failed()
	};
</script>

<svelte:window
	onbeforeunload={(event: BeforeUnloadEvent) => uploads.busy && event.preventDefault()}
/>

{#if uploads.items.length}
	<section
		bind:offsetHeight={uploads.listHeight}
		aria-label={m.uploads()}
		class="fixed inset-x-3 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+var(--bottom-bar,0px))] z-50 flex flex-col overflow-hidden rounded-2xl border bg-popover shadow-xl sm:right-4 sm:bottom-[calc(1rem+var(--bottom-bar,0px))] sm:left-auto sm:w-96"
	>
		<header class="flex min-h-14 items-center gap-1 py-2 pr-2 pl-4">
			<div class="min-w-0 flex-1">
				<h2 class="text-sm font-medium tabular-nums"><span role="status">{title}</span></h2>
				<p class="truncate text-xs text-muted-foreground tabular-nums" title={notes.join(' · ')}>
					{notes.join(' · ')}
				</p>
			</div>
			{#if canRetry && !uploads.busy}
				<Button variant="outline" size="sm" onclick={() => uploads.retryAll()}>
					<RotateCwIcon data-icon="inline-start" />
					{m.error_retry()}
				</Button>
			{/if}
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={uploads.open ? m.uploads_fold() : m.uploads_unfold()}
				aria-expanded={uploads.open}
				onclick={() => (uploads.open = !uploads.open)}
			>
				{#if uploads.open}<ChevronDownIcon />{:else}<ChevronUpIcon />{/if}
			</Button>
			{#if !uploads.busy}
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label={m.photo_close()}
					onclick={() => uploads.clear()}
				>
					<XIcon />
				</Button>
			{/if}
		</header>
		<Progress
			value={uploads.busy ? uploads.progress : 100}
			class={['h-1 rounded-none', !uploads.busy && 'invisible']}
			aria-label={m.uploads_all()}
		/>
		{#if uploads.waitingLater && !uploads.busy}
			<div class="border-t p-2">
				<Button class="w-full" onclick={() => uploads.addLater()}>
					<ImageUpIcon data-icon="inline-start" />
					{m.uploads_later({ count: Math.min(mostAtOnce, uploads.waitingLater) })}
				</Button>
			</div>
		{/if}
		{#if uploads.open}
			<ul class="max-h-[min(20rem,45dvh)] overflow-y-auto overscroll-contain border-t py-1">
				{#each rows as item (item.id)}
					{const { file, status } = $derived(item)}
					<li class="flex h-13 items-center gap-3 pr-2 pl-3">
						<span
							class="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground"
						>
							{#if item.picture}
								<img src={item.picture} alt="" class="size-full object-cover" />
							{:else if item.problem === 'type'}
								<FileXIcon class="size-4" />
							{/if}
						</span>
						<div class="min-w-0 flex-1">
							<p class="truncate text-sm">{file.name}</p>
							{#if status === 'sending'}
								<div class="flex h-4 items-center">
									<Progress value={item.progress} class="h-1" aria-label={file.name} />
								</div>
							{:else}
								<p
									class={[
										'truncate text-xs',
										status === 'failed' && item.problem !== 'type'
											? 'text-destructive'
											: 'text-muted-foreground'
									]}
								>
									{#if status === 'waiting'}{m.upload_waiting()} · {showSize(file.size)}
									{:else if status === 'done'}{showSize(file.size)}
									{:else if status === 'same'}{m.upload_same()}
									{:else}{problems[item.problem ?? 'failed'](item)}{/if}
								</p>
							{/if}
						</div>
						<div class="flex size-8 shrink-0 items-center justify-center">
							{#if status === 'waiting' || status === 'sending'}
								<Button
									variant="ghost"
									size="icon-sm"
									aria-label={m.uploads_cancel({ name: file.name })}
									onclick={() => uploads.cancel(item)}
								>
									<XIcon />
								</Button>
							{:else if status === 'done'}
								<CheckIcon class="size-4 text-chart-4" aria-label={m.upload_done()} />
							{:else if status === 'same'}
								<CopyIcon class="size-4 text-muted-foreground" aria-hidden="true" />
							{:else if item.canRetry}
								<Button
									variant="ghost"
									size="icon-sm"
									aria-label={m.uploads_retry({ name: file.name })}
									onclick={() => uploads.retry(item)}
								>
									<RotateCwIcon />
								</Button>
							{:else if item.problem !== 'type'}
								<TriangleAlertIcon class="size-4 text-destructive" aria-hidden="true" />
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
{/if}

<AlertDialog.Root
	bind:open={() => Boolean(uploads.tight), (open) => !open && (uploads.tight = undefined)}
>
	<AlertDialog.Content class="max-h-dvh overflow-x-hidden overflow-y-auto">
		<DialogPicture picture={{ moving: overfull, still: overfullStill }} />
		<AlertDialog.Header>
			<AlertDialog.Title>{m.space_title()}</AlertDialog.Title>
			<AlertDialog.Description>
				{m.space_what({
					need: showSize(uploads.tight?.need ?? 0),
					free: showSize(uploads.tight?.free ?? 0)
				})}
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer class="sm:grid sm:grid-cols-2 sm:gap-3">
			<AlertDialog.Cancel>
				<XIcon data-icon="inline-start" />
				{m.space_stop()}
			</AlertDialog.Cancel>
			<AlertDialog.Action
				onclick={() => {
					uploads.tight?.go();
					uploads.tight = undefined;
				}}
			>
				<ImageUpIcon data-icon="inline-start" />
				{m.space_go()}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
