<script lang="ts">
	import type { ClassValue } from 'svelte/elements';

	/** The chosen option, in a space as wide as the longest one, so that the button never changes. */
	type Props = { options: string[]; current: string; class?: ClassValue };
	let { options, current, class: className }: Props = $props();
</script>

<span class={['grid text-start', className]}>
	{#each new Set([current, ...options]) as option (option)}
		<span class={['col-start-1 row-start-1', option !== current && 'invisible']}>{option}</span>
	{/each}
</span>
