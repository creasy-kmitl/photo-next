<script lang="ts">
	import LinkIcon from '@lucide/svelte/icons/link';
	import LoaderCircleIcon from '@lucide/svelte/icons/loader-circle';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as InputGroup from '#lib/components/ui/input-group/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { SlugDraft } from './slug-draft.svelte';

	type Props = { draft: SlugDraft; disabled: boolean };
	let { draft, disabled }: Props = $props();
	const id = $props.id();

	let input = $state<HTMLInputElement | null>(null);
	export const focus = () => input?.focus();

	const problems = {
		missing: m.album_slug_missing,
		wrong: m.album_slug_wrong,
		taken: m.album_slug_taken
	};
	/** Nobody is told that a hyphen at the end is wrong while they are still typing. */
	let typing = $state(false);
	const early = $derived(typing && (!draft.value || /[^-]-$/.test(draft.value)));
	const error = $derived(draft.problem && !early ? problems[draft.problem]() : undefined);

	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && !event.isComposing && draft.changed) draft.reset();
	}
</script>

<Field.Field data-invalid={Boolean(error)} data-disabled={disabled}>
	<Field.Label for={id}><LinkIcon />{m.album_slug()}</Field.Label>
	<InputGroup.Root>
		<InputGroup.Addon class="pr-0"><InputGroup.Text>/album/</InputGroup.Text></InputGroup.Addon>
		<InputGroup.Input
			bind:ref={input}
			{id}
			bind:value={draft.value}
			class="pl-0.5!"
			autocomplete="off"
			autocapitalize="none"
			spellcheck="false"
			{disabled}
			aria-invalid={Boolean(error)}
			aria-describedby="{id}-note"
			oninput={() => (typing = true)}
			onblur={() => {
				typing = false;
				if (!draft.value) draft.reset();
			}}
			{onkeydown}
		/>
		<InputGroup.Addon align="inline-end">
			{#if draft.checking}
				<LoaderCircleIcon class="animate-spin motion-reduce:animate-none" />
			{/if}
		</InputGroup.Addon>
	</InputGroup.Root>
	<!-- One place that changes its text. -->
	<div id="{id}-note" aria-live="polite">
		{#if error}
			<Field.Error role={undefined}>{error}</Field.Error>
		{:else}
			<Field.Description>
				{draft.checking
					? m.album_slug_checking()
					: draft.changed && draft.value
						? m.album_slug_save()
						: m.album_slug_hint()}
			</Field.Description>
		{/if}
	</div>
</Field.Field>
