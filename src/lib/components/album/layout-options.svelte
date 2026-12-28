<script lang="ts">
	import { layoutLooks } from '#lib/components/album/layout-looks.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { photoLayouts, type PhotoLayout } from '#lib/photo-layout.js';

	type Props = { layout: PhotoLayout; onselect: (layout: PhotoLayout) => void };
	let { layout, onselect }: Props = $props();

	const looks = layoutLooks();
</script>

<DropdownMenu.RadioGroup value={layout} aria-label={m.photos_layout()}>
	{#each photoLayouts as value (value)}
		{const { name, Icon } = $derived(looks[value])}
		<DropdownMenu.RadioItem {value} closeOnSelect onSelect={() => onselect(value)}>
			<Icon />
			{name}
		</DropdownMenu.RadioItem>
	{/each}
</DropdownMenu.RadioGroup>
