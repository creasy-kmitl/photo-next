<script lang="ts">
	import ImageIcon from '@lucide/svelte/icons/image';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { localized } from '#lib/localized.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { StudioAlbum } from './types';

	/** For the menu of a button and for the one of a right click. */
	type Props = {
		sections: StudioAlbum['sections'];
		/** Whether all of the photos are in this section. */
		allIn: (section: string) => boolean;
		onput: (section: string, into: boolean) => void;
		/** Asks for the name of a new section for them. */
		onnew: () => void;
		/** Left out for people who may not change the cover. */
		oncover?: () => void;
		/** A cover is one photo. */
		single: boolean;
	};
	let { sections, allIn, onput, onnew, oncover, single }: Props = $props();
</script>

<DropdownMenu.Group>
	<DropdownMenu.Label>{m.album_sections()}</DropdownMenu.Label>
	{#each sections as { slug, name, nameEn } (slug)}
		<DropdownMenu.CheckboxItem
			closeOnSelect
			checked={allIn(slug)}
			onCheckedChange={(into: boolean) => onput(slug, into)}
		>
			{localized(name, nameEn)}
		</DropdownMenu.CheckboxItem>
	{/each}
	<DropdownMenu.Item onSelect={onnew}>
		<PlusIcon />
		{m.sections_new()}
	</DropdownMenu.Item>
</DropdownMenu.Group>
{#if oncover}
	<DropdownMenu.Separator />
	<DropdownMenu.Item disabled={!single} onSelect={oncover}>
		<ImageIcon />
		{m.photos_as_cover()}
	</DropdownMenu.Item>
{/if}
