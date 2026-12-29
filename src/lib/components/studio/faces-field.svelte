<script lang="ts">
	import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
	import ScanFaceIcon from '@lucide/svelte/icons/scan-face';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Progress } from '#lib/components/ui/progress/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { faceWork } from '#lib/face-work.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { AlbumDraft } from './album-draft.svelte';
	import type { StudioAlbum } from './types';

	/** `album`: as it is saved. */
	let { album, draft, disabled }: { album: StudioAlbum; draft: AlbumDraft; disabled: boolean } =
		$props();
	const id = $props.id();
	const number = new Intl.NumberFormat(getLocale() === 'th' ? 'th-TH' : 'en-GB');

	const work = $derived(album.faceSearch ? faceWork.of(album.id) : undefined);
</script>

<Field.Field data-disabled={disabled}>
	<div class="flex items-start justify-between gap-4">
		<Field.Content>
			<Field.Label for="{id}-faces"><ScanFaceIcon />{m.studio_faces()}</Field.Label>
			<Field.Description>{m.studio_faces_who()}</Field.Description>
		</Field.Content>
		<Switch
			id="{id}-faces"
			{disabled}
			aria-describedby="{id}-faces-care"
			bind:checked={
				() => Boolean(draft.get('faceSearch')), (value) => draft.set('faceSearch', value)
			}
		/>
	</div>
	<Field.Description id="{id}-faces-care">{m.studio_faces_care()}</Field.Description>
	{#if draft.get('faceSearch') && draft.get('visibility') === 'hide'}
		<Field.Description>{m.studio_faces_hidden()}</Field.Description>
	{/if}
	{#if work?.total || work?.failed}
		<div class="flex flex-col gap-2 rounded-xl border p-3 text-sm">
			<div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
				<span class="font-medium" role="status">
					{work.working
						? m.studio_faces_working()
						: work.failed
							? m.studio_faces_failed()
							: m.studio_faces_done()}
				</span>
				{#if work.total}
					<span class="text-muted-foreground tabular-nums">
						{m.studio_faces_progress({
							done: number.format(work.done),
							total: number.format(work.total)
						})}
					</span>
				{/if}
			</div>
			{#if work.total && (work.working || work.failed)}
				<Progress
					value={work.done}
					max={work.total}
					class="h-2"
					aria-label={m.studio_faces_working()}
				/>
			{/if}
			{#if work.working}
				<p class="text-muted-foreground">{m.studio_faces_stay()}</p>
			{:else if work.failed}
				<Button
					variant="outline"
					size="sm"
					class="self-start bg-transparent"
					onclick={() => faceWork.retry(album.id)}
				>
					<RotateCwIcon data-icon="inline-start" />
					{m.error_retry()}
				</Button>
			{/if}
		</div>
	{/if}
</Field.Field>
