<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import HeartIcon from '@lucide/svelte/icons/heart';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';

	/** The name stays the same and `aria-pressed` tells the state, for people who cannot see it. */
	let { favorite, ...rest }: { favorite: boolean } & ComponentProps<typeof Button> = $props();
</script>

<Button
	variant="ghost"
	size="icon"
	aria-label={m.photo_favorite()}
	aria-pressed={favorite}
	{...rest}
>
	<HeartIcon class={['size-5', favorite && 'fill-rose-500 text-rose-500']} />
</Button>
