<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import unplugged from './art/unplugged.svg?inline';
	import { i18n } from './i18n.svelte';

	let { onreset }: { onreset: () => void } = $props();
</script>

<Empty.Root class="border">
	<Empty.Header>
		<Empty.Media><img src={unplugged} alt="" class="h-44 w-auto" /></Empty.Media>
		<Empty.Title>{i18n.t.none}</Empty.Title>
	</Empty.Header>
	<Empty.Content><Button variant="outline" onclick={onreset}>{i18n.t.reset}</Button></Empty.Content>
</Empty.Root>
