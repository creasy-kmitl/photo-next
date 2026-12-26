<script lang="ts">
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import SteadyLabel from '#lib/components/steady-label.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	type Props = { years: number[]; year?: number; onselect: (year: number | undefined) => void };
	let { years, year, onselect }: Props = $props();

	/** Thai pages count years in the Buddhist era. Addresses and the API never do. */
	const yearName = (year: number) => String(getLocale() === 'th' ? year + 543 : year);
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="outline" size="lg" class="h-11 bg-transparent">
				<CalendarDaysIcon />
				<span class="sr-only">{m.albums_year()}</span>
				<SteadyLabel
					options={[m.albums_year_all(), ...years.map(yearName)]}
					current={year ? yearName(year) : m.albums_year_all()}
					class="tabular-nums"
				/>
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<!-- A solid background, as in the language menu. -->
	<DropdownMenu.Content align="end" class="max-h-80 min-w-36 bg-popover">
		<DropdownMenu.RadioGroup value={String(year ?? '')} aria-label={m.albums_year()}>
			<!-- Says which year it is, because album names often hold the year of the event. -->
			<DropdownMenu.Label aria-hidden="true">{m.albums_year()}</DropdownMenu.Label>
			<DropdownMenu.RadioItem value="" closeOnSelect onSelect={() => onselect(undefined)}>
				<CalendarDaysIcon />
				{m.albums_year_all()}
			</DropdownMenu.RadioItem>
			{#each years as option (option)}
				<DropdownMenu.RadioItem
					value={String(option)}
					closeOnSelect
					onSelect={() => onselect(option)}
				>
					<CalendarIcon />
					{yearName(option)}
				</DropdownMenu.RadioItem>
			{/each}
		</DropdownMenu.RadioGroup>
	</DropdownMenu.Content>
</DropdownMenu.Root>
