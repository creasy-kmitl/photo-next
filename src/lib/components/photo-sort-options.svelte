<script lang="ts">
	import { sortLooks } from '#lib/components/photo-sort-looks.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { photoSorts, type PhotoSort } from '#lib/photo-sort.js';

	type Props = { sort: PhotoSort; onselect: (sort: PhotoSort) => void };
	let { sort, onselect }: Props = $props();

	const looks = sortLooks();
</script>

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
