<script lang="ts">
	import type { Snippet } from 'svelte';

	/** One thing in the account: what it is, what it is now, and a button that changes it. */
	type Props = { label: string; children: Snippet; action?: Snippet };
	let { label, children, action }: Props = $props();
</script>

<div class="flex items-center gap-4 border-t py-4 last:border-b">
	<div class="flex min-w-0 flex-1 flex-col gap-0.5">
		<h3 class="text-sm text-muted-foreground">{label}</h3>
		<div class="min-w-0">{@render children()}</div>
	</div>
	{@render action?.()}
</div>
