<script lang="ts">
	import type { AlbumPhoto } from '#lib/album-photos.svelte.js';
	import FavoriteButton from './favorite-button.svelte';
	import PhotoCredit from './photo-credit.svelte';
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
		favorite: boolean;
		/** Shows the heart all the time, and not only on a favorite or under the mouse. */
		showHeart: boolean;
		onopen: () => void;
		onselect: (selected: boolean) => void;
		onfavorite: () => void;
		class?: string;
		style?: string;
	};
	let {
		photo,
		index,
		href,
		selecting,
		selected,
		favorite,
		showHeart,
		onopen,
		onselect,
		onfavorite,
		class: className,
		style
	}: Props = $props();

	/** Set by the first visit of the mouse or the focus, so that a long list does not load every name and picture. */
	let near = $state(false);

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
			selecting ? selected && 'scale-110' : 'group-hover:brightness-90'
		]}
	/>
	{#if photo.uploader && near}
		<!-- Touch screens have no hover. The name is in the details there. -->
		<PhotoCredit
			person={photo.uploader}
			class="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/80 to-transparent pt-12 pr-11 pb-2 pl-2.5 text-sm text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-has-focus-visible:opacity-100 motion-reduce:transition-none starting:opacity-0! [@media(hover:none)]:hidden"
			avatarClass="@max-[9rem]:hidden"
			labelClass="text-xs text-white/80"
		/>
	{/if}
{/snippet}

<div
	class={['group @container relative focus-within:z-10', className]}
	{style}
	role="presentation"
	onpointerenter={() => (near = true)}
	onfocusin={() => (near = true)}
>
	{#if selecting}
		<label
			class={[
				'absolute inset-0 cursor-pointer overflow-hidden rounded-[inherit] bg-muted',
				selected && 'outline-2 outline-offset-2 outline-primary sm:outline-3'
			]}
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
			class="absolute inset-0 overflow-hidden rounded-[inherit] bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring"
		>
			{@render picture()}
		</a>
		<!-- On touch screens the heart of other photos is in the full screen view. -->
		<FavoriteButton
			{favorite}
			onclick={onfavorite}
			class={[
				'absolute right-1.5 bottom-1.5 size-8 rounded-full bg-black/40 text-white hover:bg-black/60 hover:text-white',
				!favorite &&
					!showHeart &&
					'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:hidden'
			]}
		/>
	{/if}
</div>
