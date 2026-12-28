<script lang="ts">
	import type { ClassValue } from 'svelte/elements';
	import { layoutLooks } from '#lib/components/album/layout-looks.js';
	import LayoutOptions from '#lib/components/album/layout-options.svelte';
	import SteadyLabel from '#lib/components/steady-label.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { photoLayouts, type PhotoLayout } from '#lib/photo-layout.js';

	type Props = {
		layout: PhotoLayout;
		onselect: (layout: PhotoLayout) => void;
		disabled?: boolean;
		class?: ClassValue;
	};
	let { layout, onselect, disabled, class: className }: Props = $props();

	const looks = layoutLooks();
	const names = photoLayouts.map((value) => looks[value].name);
	const { name, Icon: Current } = $derived(looks[layout]);
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger {disabled}>
		{#snippet child({ props })}
			<Button {...props} variant="outline" class={['h-11 rounded-album bg-transparent', className]}>
				<Current />
				<span class="sr-only">{m.photos_layout()}</span>
				<SteadyLabel options={names} current={name} />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<!-- A solid background, as in the language menu. -->
	<DropdownMenu.Content align="end" class="min-w-40 bg-popover">
		<LayoutOptions {layout} {onselect} />
	</DropdownMenu.Content>
</DropdownMenu.Root>
