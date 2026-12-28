<script lang="ts">
	import EllipsisIcon from '@lucide/svelte/icons/ellipsis';
	import ListChecksIcon from '@lucide/svelte/icons/list-checks';
	import type { ClassValue } from 'svelte/elements';
	import LayoutOptions from '#lib/components/album/layout-options.svelte';
	import PhotoSortOptions from '#lib/components/photo-sort-options.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PhotoLayout } from '#lib/photo-layout.js';
	import type { PhotoSort } from '#lib/photo-sort.js';

	type Props = {
		sort: PhotoSort;
		onsort: (sort: PhotoSort) => void;
		layout: PhotoLayout;
		onlayout: (layout: PhotoLayout) => void;
		/** Left out while people are choosing photos already. */
		onchoose?: () => void;
		/** The photos are still on their way. */
		waiting?: boolean;
		disabled?: boolean;
		class?: ClassValue;
		ref?: HTMLElement | null;
	};
	let {
		sort,
		onsort,
		layout,
		onlayout,
		onchoose,
		waiting,
		disabled,
		class: className,
		ref = $bindable(null)
	}: Props = $props();
</script>

<!-- For phones: everything that has a button of its own on larger screens, to leave room for the sections. -->
<DropdownMenu.Root>
	<DropdownMenu.Trigger {disabled}>
		{#snippet child({ props })}
			<Button
				{...props}
				bind:ref
				variant="outline"
				class={['size-11 rounded-album bg-transparent p-0', className]}
				aria-label={m.photos_more()}
			>
				<EllipsisIcon />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<!-- A solid background, as in the language menu. -->
	<DropdownMenu.Content align="end" class="min-w-48 bg-popover">
		{#if onchoose}
			<DropdownMenu.Item disabled={waiting} onSelect={onchoose}>
				<ListChecksIcon />
				{m.photos_select()}
			</DropdownMenu.Item>
			<DropdownMenu.Separator />
		{/if}
		<PhotoSortOptions {sort} onselect={onsort} />
		<DropdownMenu.Separator />
		<LayoutOptions {layout} onselect={onlayout} />
	</DropdownMenu.Content>
</DropdownMenu.Root>
