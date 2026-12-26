<script lang="ts">
	import type { AlbumPhoto } from '#lib/album-photos.svelte.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { m } from '#lib/paraglide/messages.js';

	type Props = {
		photo: AlbumPhoto;
		/** Its place in the list, from 0. */
		index: number;
		href: string;
		/** People are choosing photos, so a press chooses this one and does not open it. */
		selecting: boolean;
		selected: boolean;
		onopen: () => void;
		onselect: (selected: boolean) => void;
		class?: string;
		style?: string;
	};
	let {
		photo,
		index,
		href,
		selecting,
		selected,
		onopen,
		onselect,
		class: className,
		style
	}: Props = $props();

	const name = $derived(m.photo_number({ number: index + 1 }));

	function open(event: MouseEvent) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		onopen();
	}
</script>

{#snippet picture()}
	<!-- The first ones are on screen at once. The rest wait until they are close. -->
	<img
		src={photo.thumbUrl ?? photo.previewUrl}
		alt=""
		loading={index < 8 ? 'eager' : 'lazy'}
		decoding="async"
		class={[
			'size-full object-cover transition duration-200 motion-reduce:transition-none',
			selecting ? selected && 'scale-90 rounded-lg' : 'group-hover:brightness-90'
		]}
	/>
{/snippet}

{#if selecting}
	<label
		class={['group relative block cursor-pointer overflow-hidden bg-muted', className]}
		{style}
		data-photo={photo.id}
	>
		{@render picture()}
		<Checkbox
			checked={selected}
			onCheckedChange={onselect}
			aria-label={name}
			class="absolute top-2 left-2 size-6 rounded-full border-white bg-black/30 shadow-sm"
		/>
	</label>
{:else}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- the page makes the address -->
	<a
		{href}
		onclick={open}
		aria-label={name}
		data-photo={photo.id}
		class={[
			'group relative block overflow-hidden bg-muted outline-none focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring',
			className
		]}
		{style}
	>
		{@render picture()}
	</a>
{/if}
