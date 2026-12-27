<script lang="ts">
	import type { Snippet } from 'svelte';

	/** One of a list, such as a device: a logo or icon, its name, more about it, and a button. */
	type Props = { title: string; text?: string; media: Snippet; action?: Snippet };
	let { title, text, media, action }: Props = $props();
</script>

<li class="flex items-center gap-4 border-t py-4 last:border-b">
	<span class="flex size-6 shrink-0 items-center justify-center">{@render media()}</span>
	<div class="flex min-w-0 flex-1 flex-col gap-0.5">
		<p class="font-medium wrap-anywhere">{title}</p>
		{#if text}<p class="text-sm wrap-anywhere text-muted-foreground">{text}</p>{/if}
	</div>
	{@render action?.()}
</li>
