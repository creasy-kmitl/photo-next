<script lang="ts">
	/** Says for a moment that something worked, or did not. */
	let shown = $state.raw<{ text: string; ok: boolean }>();
	let timer: ReturnType<typeof setTimeout> | undefined;
	export function say(text: string, ok = true) {
		clearTimeout(timer);
		shown = { text, ok };
		timer = setTimeout(() => (shown = undefined), ok ? 2500 : 5000);
	}
</script>

<!-- Always here, because screen readers only announce what changes inside it. -->
<div role="status" class="pointer-events-none fixed inset-x-3 top-18 z-60 flex justify-center">
	{#if shown}
		<p
			class={[
				'rounded-md px-4 py-2 text-sm shadow-lg',
				shown.ok ? 'bg-foreground text-background' : 'bg-destructive text-white'
			]}
		>
			{shown.text}
		</p>
	{/if}
</div>
