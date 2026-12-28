<script lang="ts">
	import type { Component } from 'svelte';
	import { Spinner } from '#lib/components/ui/spinner/index.js';

	/** The icon before the text of a button. While `busy`, a spinner of the same size takes its place. */
	type Props = { icon: Component<{ 'data-icon'?: string }>; busy: boolean };
	let { icon: Icon, busy }: Props = $props();
</script>

{#if busy}
	<Spinner data-icon="inline-start" role="presentation" aria-hidden="true" />
{:else}
	<Icon data-icon="inline-start" />
{/if}
