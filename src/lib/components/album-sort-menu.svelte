<script lang="ts">
	import ArrowUpDownIcon from '@lucide/svelte/icons/arrow-up-down';
	import { albumSorts, type AlbumSort } from '#lib/album-sort.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { m } from '#lib/paraglide/messages.js';

	type Props = { sort: AlbumSort; onselect: (sort: AlbumSort) => void };
	let { sort, onselect }: Props = $props();

	const names = {
		newest: m.albums_sort_newest(),
		oldest: m.albums_sort_oldest(),
		photos: m.albums_sort_photos()
	} satisfies Record<AlbumSort, string>;
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<!-- On phones only the icon shows, to leave room for the categories. -->
			<Button {...props} variant="outline" size="lg" class="shrink-0 bg-transparent">
				<ArrowUpDownIcon />
				<span class="sr-only">{m.albums_sort()}</span>
				<span class="max-sm:sr-only">{names[sort]}</span>
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<!-- A solid background, as in the language menu. -->
	<DropdownMenu.Content align="end" class="min-w-44 bg-popover">
		<DropdownMenu.RadioGroup value={sort} aria-label={m.albums_sort()}>
			{#each albumSorts as option (option)}
				<DropdownMenu.RadioItem value={option} closeOnSelect onSelect={() => onselect(option)}>
					{names[option]}
				</DropdownMenu.RadioItem>
			{/each}
		</DropdownMenu.RadioGroup>
	</DropdownMenu.Content>
</DropdownMenu.Root>
