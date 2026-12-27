<script lang="ts">
	import ArrowUpDownIcon from '@lucide/svelte/icons/arrow-up-down';
	import CalendarArrowDownIcon from '@lucide/svelte/icons/calendar-arrow-down';
	import CalendarArrowUpIcon from '@lucide/svelte/icons/calendar-arrow-up';
	import type { ClassValue } from 'svelte/elements';
	import SteadyLabel from '#lib/components/steady-label.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { photoSorts, type PhotoSort } from '#lib/photo-sort.js';

	type Props = {
		sort: PhotoSort;
		onselect: (sort: PhotoSort) => void;
		disabled?: boolean;
		class?: ClassValue;
		/** Hides the text where there is no room for it. */
		labelClass?: string;
	};
	let { sort, onselect, disabled, class: className, labelClass }: Props = $props();

	const looks = {
		newest: { name: m.photos_sort_newest(), Icon: CalendarArrowDownIcon },
		oldest: { name: m.photos_sort_oldest(), Icon: CalendarArrowUpIcon }
	} satisfies Record<PhotoSort, unknown>;
	const names = photoSorts.map((value) => looks[value].name);
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger {disabled}>
		{#snippet child({ props })}
			<Button {...props} variant="outline" class={['bg-transparent', className]}>
				<ArrowUpDownIcon />
				<span class="sr-only">{m.photos_sort()}</span>
				<SteadyLabel options={names} current={looks[sort].name} class={labelClass} />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<!-- A solid background, as in the language menu. -->
	<DropdownMenu.Content align="end" class="min-w-44 bg-popover">
		<DropdownMenu.RadioGroup value={sort} aria-label={m.photos_sort()}>
			{#each photoSorts as value (value)}
				{const { name, Icon } = $derived(looks[value])}
				<DropdownMenu.RadioItem
					{value}
					closeOnSelect
					onSelect={() => value !== sort && onselect(value)}
				>
					<Icon />
					{name}
				</DropdownMenu.RadioItem>
			{/each}
		</DropdownMenu.RadioGroup>
	</DropdownMenu.Content>
</DropdownMenu.Root>
