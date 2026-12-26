<script lang="ts">
	import LayoutDashboardIcon from '@lucide/svelte/icons/layout-dashboard';
	import LayoutGridIcon from '@lucide/svelte/icons/layout-grid';
	import SteadyLabel from '#lib/components/steady-label.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { photoLayouts, type PhotoLayout } from '#lib/photo-layout.js';

	type Props = { layout: PhotoLayout; onselect: (layout: PhotoLayout) => void; disabled?: boolean };
	let { layout, onselect, disabled }: Props = $props();

	const looks = {
		grid: { name: m.photos_layout_grid(), Icon: LayoutGridIcon },
		masonry: { name: m.photos_layout_masonry(), Icon: LayoutDashboardIcon }
	} satisfies Record<PhotoLayout, unknown>;
	const names = photoLayouts.map((value) => looks[value].name);
	const { name, Icon: Current } = $derived(looks[layout]);
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger {disabled}>
		{#snippet child({ props })}
			<!-- On phones only the icon shows, to leave room for the sections. -->
			<Button {...props} variant="outline" class="h-11 rounded-album bg-transparent">
				<Current />
				<span class="sr-only">{m.photos_layout()}</span>
				<SteadyLabel options={names} current={name} class="max-sm:sr-only" />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<!-- A solid background, as in the language menu. -->
	<DropdownMenu.Content align="end" class="min-w-40 bg-popover">
		<DropdownMenu.RadioGroup value={layout} aria-label={m.photos_layout()}>
			{#each photoLayouts as value (value)}
				{const { name, Icon } = $derived(looks[value])}
				<DropdownMenu.RadioItem {value} closeOnSelect onSelect={() => onselect(value)}>
					<Icon />
					{name}
				</DropdownMenu.RadioItem>
			{/each}
		</DropdownMenu.RadioGroup>
	</DropdownMenu.Content>
</DropdownMenu.Root>
