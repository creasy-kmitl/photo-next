<script lang="ts">
	import SearchIcon from '@lucide/svelte/icons/search';
	import XIcon from '@lucide/svelte/icons/x';
	import * as InputGroup from '#lib/components/ui/input-group/index.js';
	import { i18n } from './i18n.svelte';

	let { value = $bindable('') }: { value?: string } = $props();
</script>

<InputGroup.Root class="h-11 sm:max-w-xs">
	<InputGroup.Addon><SearchIcon /></InputGroup.Addon>
	<InputGroup.Input
		id="album-search"
		bind:value
		class="text-base"
		placeholder={i18n.t.search}
		aria-label={i18n.t.search}
	/>
	{#if value}
		<InputGroup.Addon align="inline-end">
			<InputGroup.Button size="icon-xs" aria-label={i18n.t.clear} onclick={() => (value = '')}>
				<XIcon />
			</InputGroup.Button>
		</InputGroup.Addon>
	{/if}
</InputGroup.Root>
