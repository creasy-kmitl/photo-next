<script lang="ts">
	import ArrowUpDownIcon from '@lucide/svelte/icons/arrow-up-down';
	import CalendarArrowDownIcon from '@lucide/svelte/icons/calendar-arrow-down';
	import CalendarArrowUpIcon from '@lucide/svelte/icons/calendar-arrow-up';
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import ImagesIcon from '@lucide/svelte/icons/images';
	import { albumSorts, type AlbumSort } from '#lib/album-sort.js';
	import SteadyLabel from '#lib/components/steady-label.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	/** The order of the albums, and the year they are from. */
	type Props = {
		sort: AlbumSort;
		onsort: (sort: AlbumSort) => void;
		/** Without years there is nothing to choose, and the menu has only the order. */
		years: number[];
		year?: number;
		onyear: (year: number | undefined) => void;
	};
	let { sort, onsort, years, year, onyear }: Props = $props();

	const looks = {
		newest: { name: m.albums_sort_newest(), Icon: CalendarArrowDownIcon },
		oldest: { name: m.albums_sort_oldest(), Icon: CalendarArrowUpIcon },
		photos: { name: m.albums_sort_photos(), Icon: ImagesIcon }
	} satisfies Record<AlbumSort, unknown>;
	const options = albumSorts.map((value) => ({ value, ...looks[value] }));

	/** Thai pages count years in the Buddhist era. Addresses and the API never do. */
	const yearName = (year: number) => String(getLocale() === 'th' ? year + 543 : year);
	/** A chosen year has to be seen, or people wonder where the other albums are. */
	const label = (name: string, year?: number) => (year ? `${name} · ${yearName(year)}` : name);
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<!-- On phones only the icon or a chosen year shows, to leave room for the search. -->
			<Button
				{...props}
				variant="outline"
				size="lg"
				class="h-11 bg-transparent max-sm:w-11 max-sm:px-0"
			>
				<ArrowUpDownIcon class={year ? 'max-sm:hidden' : ''} />
				<span class="sr-only">{m.albums_sort()}</span>
				{#if year}<span class="text-xs tabular-nums sm:hidden">{yearName(year)}</span>{/if}
				<SteadyLabel
					options={options.map(({ name }) => label(name, year ?? 2026))}
					current={label(looks[sort].name, year)}
					class="tabular-nums max-sm:hidden"
				/>
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<!-- A solid background, as in the language menu. -->
	<DropdownMenu.Content align="end" class="max-h-96 min-w-48 bg-popover">
		<DropdownMenu.RadioGroup value={sort} aria-label={m.albums_sort()}>
			<DropdownMenu.Label aria-hidden="true">{m.albums_sort()}</DropdownMenu.Label>
			{#each options as { value, name, Icon } (value)}
				<DropdownMenu.RadioItem {value} closeOnSelect onSelect={() => onsort(value)}>
					<Icon />
					{name}
				</DropdownMenu.RadioItem>
			{/each}
		</DropdownMenu.RadioGroup>
		{#if years.length > 1 || year}
			<DropdownMenu.Separator />
			<DropdownMenu.RadioGroup value={String(year ?? '')} aria-label={m.albums_year()}>
				<!-- Says which year it is, because album names often hold the year of the event. -->
				<DropdownMenu.Label aria-hidden="true">{m.albums_year()}</DropdownMenu.Label>
				<DropdownMenu.RadioItem value="" closeOnSelect onSelect={() => onyear(undefined)}>
					<CalendarDaysIcon />
					{m.albums_year_all()}
				</DropdownMenu.RadioItem>
				{#each years as option (option)}
					<DropdownMenu.RadioItem
						value={String(option)}
						closeOnSelect
						onSelect={() => onyear(option)}
					>
						<CalendarIcon />
						{yearName(option)}
					</DropdownMenu.RadioItem>
				{/each}
			</DropdownMenu.RadioGroup>
		{/if}
	</DropdownMenu.Content>
</DropdownMenu.Root>
