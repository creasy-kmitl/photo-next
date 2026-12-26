<script lang="ts">
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import SteadyLabel from '#lib/components/steady-label.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { Visibility } from './types';
	import { visibilities, visibilityOf } from './visibility';

	type Props = { value: Visibility; disabled: boolean; onchoose: (value: Visibility) => void };
	let { value, disabled, onchoose }: Props = $props();
	const current = $derived(visibilityOf(value));
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger {disabled}>
		{#snippet child({ props })}
			<Button {...props} variant="outline" class="w-full bg-transparent">
				<current.Icon data-icon="inline-start" />
				<span class="sr-only">{m.visibility()}</span>
				<SteadyLabel
					options={visibilities.map(({ name }) => name())}
					current={current.name()}
					class="flex-1"
				/>
				<ChevronDownIcon data-icon="inline-end" />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="start" class="min-w-60 bg-popover">
		<DropdownMenu.RadioGroup {value} aria-label={m.visibility()}>
			{#each visibilities as { value: option, name, hint, Icon } (option)}
				<DropdownMenu.RadioItem
					value={option}
					closeOnSelect
					onSelect={() => option !== value && onchoose(option)}
				>
					<Icon />
					<span class="flex flex-col">
						{name()}
						<span class="text-xs text-muted-foreground">{hint()}</span>
					</span>
				</DropdownMenu.RadioItem>
			{/each}
		</DropdownMenu.RadioGroup>
	</DropdownMenu.Content>
</DropdownMenu.Root>
