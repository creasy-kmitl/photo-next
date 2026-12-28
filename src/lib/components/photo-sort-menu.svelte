<script lang="ts">
	import ArrowUpDownIcon from '@lucide/svelte/icons/arrow-up-down';
	import type { ClassValue } from 'svelte/elements';
	import { sortLooks } from '#lib/components/photo-sort-looks.js';
	import PhotoSortOptions from '#lib/components/photo-sort-options.svelte';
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

	const looks = sortLooks();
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
		<PhotoSortOptions {sort} {onselect} />
	</DropdownMenu.Content>
</DropdownMenu.Root>
