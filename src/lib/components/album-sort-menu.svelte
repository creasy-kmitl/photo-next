<script lang="ts">
	import ArrowUpDownIcon from '@lucide/svelte/icons/arrow-up-down';
	import CalendarArrowDownIcon from '@lucide/svelte/icons/calendar-arrow-down';
	import CalendarArrowUpIcon from '@lucide/svelte/icons/calendar-arrow-up';
	import ImagesIcon from '@lucide/svelte/icons/images';
	import { albumSorts, type AlbumSort } from '#lib/album-sort.js';
	import SteadyLabel from '#lib/components/steady-label.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { m } from '#lib/paraglide/messages.js';

	type Props = { sort: AlbumSort; onselect: (sort: AlbumSort) => void };
	let { sort, onselect }: Props = $props();

	const looks = {
		newest: { name: m.albums_sort_newest(), Icon: CalendarArrowDownIcon },
		oldest: { name: m.albums_sort_oldest(), Icon: CalendarArrowUpIcon },
		photos: { name: m.albums_sort_photos(), Icon: ImagesIcon }
	} satisfies Record<AlbumSort, unknown>;
	const options = albumSorts.map((value) => ({ value, ...looks[value] }));
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<!-- On phones only the icon shows, to leave room for the search box. -->
			<Button {...props} variant="outline" size="lg" class="h-11 bg-transparent">
				<ArrowUpDownIcon />
				<span class="sr-only">{m.albums_sort()}</span>
				<SteadyLabel
					options={options.map(({ name }) => name)}
					current={looks[sort].name}
					class="max-sm:sr-only"
				/>
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<!-- A solid background, as in the language menu. -->
	<DropdownMenu.Content align="end" class="min-w-44 bg-popover">
		<DropdownMenu.RadioGroup value={sort} aria-label={m.albums_sort()}>
			{#each options as { value, name, Icon } (value)}
				<DropdownMenu.RadioItem {value} closeOnSelect onSelect={() => onselect(value)}>
					<Icon />
					{name}
				</DropdownMenu.RadioItem>
			{/each}
		</DropdownMenu.RadioGroup>
	</DropdownMenu.Content>
</DropdownMenu.Root>
