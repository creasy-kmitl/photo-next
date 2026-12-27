<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import LoaderCircleIcon from '@lucide/svelte/icons/loader-circle';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as InputGroup from '#lib/components/ui/input-group/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { UsernameDraft } from '#lib/username-draft.svelte.js';
	import { longestUsername, shortestUsername } from '#lib/username.js';

	/** `tried`: someone tried to save, so an empty field is a mistake now. */
	type Props = { draft: UsernameDraft; tried: boolean };
	let { draft, tried }: Props = $props();

	const id = $props.id();
	const limits = { min: shortestUsername, max: longestUsername };
	const problems = {
		characters: m.username_characters,
		short: () => m.username_short(limits),
		long: () => m.username_long(limits),
		dots: m.username_dots,
		reserved: m.username_reserved,
		taken: m.username_taken
	};

	/** Nobody is told that a name is too short, or ends with a dot, while they are still typing it. */
	let typing = $state(false);
	const early = $derived(typing && (draft.problem === 'short' || draft.problem === 'dots'));
	const problem = $derived(tried && !draft.value ? 'short' : draft.problem);
	const error = $derived(problem && !early ? problems[problem]() : undefined);
</script>

<Field.Field data-invalid={Boolean(error)}>
	<Field.Label for={id} class="sr-only">{m.username()}</Field.Label>
	<InputGroup.Root>
		<InputGroup.Addon class="text-base md:text-sm">@</InputGroup.Addon>
		<InputGroup.Input
			{id}
			bind:value={draft.value}
			name="username"
			autocomplete="off"
			autocapitalize="none"
			spellcheck="false"
			class="pl-0.5!"
			aria-invalid={Boolean(error)}
			aria-describedby="{id}-note"
			oninput={() => (typing = true)}
			onblur={() => (typing = false)}
		/>
		<InputGroup.Addon align="inline-end">
			{#if draft.checking}
				<LoaderCircleIcon class="animate-spin motion-reduce:animate-none" />
			{:else if draft.free}
				<CheckIcon class="text-foreground" />
			{/if}
		</InputGroup.Addon>
	</InputGroup.Root>
	<!-- One line that changes its text, so that nothing below it moves. -->
	<div id="{id}-note" aria-live="polite">
		{#if error}
			<Field.Error role={undefined}>{error}</Field.Error>
		{:else}
			<Field.Description>
				{draft.checking
					? m.username_checking()
					: draft.free
						? m.username_free()
						: m.username_hint(limits)}
			</Field.Description>
		{/if}
	</div>
</Field.Field>
