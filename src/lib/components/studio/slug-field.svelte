<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import LoaderCircleIcon from '@lucide/svelte/icons/loader-circle';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as InputGroup from '#lib/components/ui/input-group/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { SlugDraft } from './slug-draft.svelte';

	type Props = { draft: SlugDraft; disabled: boolean; onsave: () => void };
	let { draft, disabled, onsave }: Props = $props();
	const id = $props.id();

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
		if (event.isComposing) return;
		if (event.key === 'Enter') {
			event.preventDefault();
			onsave();
		} else if (event.key === 'Escape' && draft.changed) draft.reset();
	}
</script>

<Field.Field data-invalid={Boolean(error)} data-disabled={disabled}>
	<Field.Label for={id}>{m.album_slug()}</Field.Label>
	<InputGroup.Root>
		<InputGroup.Addon class="pr-0"><InputGroup.Text>/album/</InputGroup.Text></InputGroup.Addon>
		<InputGroup.Input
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
				// Leaving the field is not a yes to breaking links, but a wrong one must not stay either.
				if (!draft.value) draft.reset();
			}}
			{onkeydown}
		/>
		<InputGroup.Addon align="inline-end">
			{#if draft.checking}
				<LoaderCircleIcon class="animate-spin motion-reduce:animate-none" />
			{:else if draft.changed && !draft.problem}
				<InputGroup.Button variant="default" size="xs" onclick={onsave}>
					<CheckIcon data-icon="inline-start" />
					{m.save()}
				</InputGroup.Button>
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
