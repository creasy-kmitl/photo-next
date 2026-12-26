<script lang="ts">
	import TimerIcon from '@lucide/svelte/icons/timer';
	import SteadyLabel from '#lib/components/steady-label.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { slideshowTimes } from '#lib/slideshow-time.js';

	/** How long each photo stays in the slideshow. */
	type Props = { seconds: number; open: boolean; onselect: (seconds: number) => void };
	let { seconds, open = $bindable(), onselect }: Props = $props();

	const name = (seconds: number) => m.slideshow_seconds({ seconds });
</script>

<DropdownMenu.Root bind:open>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="ghost">
				<TimerIcon data-icon="inline-start" />
				<span class="sr-only">{m.slideshow_time()}</span>
				<SteadyLabel options={slideshowTimes.map(name)} current={name(seconds)} />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<!-- A solid background, as in the language menu. -->
	<DropdownMenu.Content align="end" side="top" class="dark min-w-36 bg-popover">
		<DropdownMenu.RadioGroup value={String(seconds)} aria-label={m.slideshow_time()}>
			<DropdownMenu.Label aria-hidden="true">{m.slideshow_time()}</DropdownMenu.Label>
			{#each slideshowTimes as option (option)}
				<DropdownMenu.RadioItem
					value={String(option)}
					closeOnSelect
					onSelect={() => onselect(option)}
				>
					<TimerIcon />
					{name(option)}
				</DropdownMenu.RadioItem>
			{/each}
		</DropdownMenu.RadioGroup>
	</DropdownMenu.Content>
</DropdownMenu.Root>
