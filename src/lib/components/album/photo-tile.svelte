<script lang="ts">
	import type { AlbumPhoto } from '#lib/album-photos.svelte.js';
	import { blurBehind } from '#lib/blur.js';
	import { fadeIn } from '#lib/fade-in.js';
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
		/** The menu of a right click is open for this photo alone. */
		aimed: boolean;
		favorite: boolean;
		/** Shows the heart all the time, and not only on a favorite or under the mouse. */
		showHeart: boolean;
		onpress: (event: MouseEvent) => void;
		/** Its checkbox was changed with the keyboard. */
		ontoggle: () => void;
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
		aimed,
		favorite,
		showHeart,
		onpress,
		ontoggle,
		onfavorite,
		class: className,
		style
	}: Props = $props();

	/** Set by the first visit of the mouse or the focus, so that a long list does not load every name and picture. */
	let near = $state(false);

	const name = $derived(m.photo_number({ number: index + 1 }));

	// Before the checkbox gets it, which only knows about one photo.
	function onclickcapture(event: MouseEvent) {
		if ((event.target as Element).closest('[data-photo]')) onpress(event);
	}
</script>

{#snippet picture()}
	<!-- The first ones are on screen at once. The rest wait until they are close. -->
	<img
		src={photo.thumbUrl ?? photo.previewUrl}
		alt=""
		loading={index < 8 ? 'eager' : 'lazy'}
		decoding="async"
		{@attach fadeIn}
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
	{onclickcapture}
	onpointerenter={() => (near = true)}
	onfocusin={() => (near = true)}
>
	{#if selecting}
		<label
			class={[
				'absolute inset-0 cursor-pointer scroll-mt-32 scroll-mb-4 overflow-hidden rounded-[inherit] bg-muted has-focus-visible:ring-3 has-focus-visible:ring-foreground',
				selected && 'outline-2 outline-offset-2 outline-primary sm:outline-3',
				aimed && 'outline-2 outline-offset-2 outline-foreground'
			]}
			data-photo={photo.id}
			style={blurBehind(photo.blurUrl)}
		>
			{@render picture()}
			<Checkbox
				bind:checked={() => selected, ontoggle}
				aria-label={name}
				class="absolute top-2 left-2 size-6 rounded-full border-white bg-black/30 shadow-sm focus-visible:ring-0"
			/>
		</label>
	{:else}
		<!-- A press opens the photo from what is here already, so there is nothing to fetch ahead. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -- the page makes the address -->
		<a
			{href}
			aria-label={name}
			data-photo={photo.id}
			style={blurBehind(photo.blurUrl)}
			data-sveltekit-preload-data="off"
			class="absolute inset-0 scroll-mt-32 scroll-mb-4 overflow-hidden rounded-[inherit] bg-muted outline-none focus-visible:ring-3 focus-visible:ring-foreground"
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
