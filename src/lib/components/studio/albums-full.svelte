<script lang="ts">
	import InboxIcon from '@lucide/svelte/icons/inbox';
	import overfull from '#lib/assets/overfull.svg';
	import overfullStill from '#lib/assets/overfull-still.svg';
	import MovingPicture from '#lib/components/moving-picture.svelte';
	import RequestDialog from '#lib/components/request-dialog.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { showNumber } from './format';

	/** In place of a new album, for someone who has as many as they may have. */
	let { made, limit }: { made: number; limit: number } = $props();
	let asking = $state(false);
</script>

<Empty.Root>
	<Empty.Header>
		<Empty.Media>
			<MovingPicture picture={{ moving: overfull, still: overfullStill }} class="h-40 w-auto" />
		</Empty.Media>
		<Empty.Title>{m.new_album_full()}</Empty.Title>
		<Empty.Description>
			{m.new_album_full_hint({ made: showNumber(made), limit: showNumber(limit) })}
		</Empty.Description>
	</Empty.Header>
	<Empty.Content>
		<Button onclick={() => (asking = true)}>
			<InboxIcon data-icon="inline-start" />
			{m.ask_more_title()}
		</Button>
	</Empty.Content>
</Empty.Root>

{#if asking}<RequestDialog onclose={() => (asking = false)} />{/if}
