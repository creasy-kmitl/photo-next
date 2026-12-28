<script lang="ts">
	import ImageIcon from '@lucide/svelte/icons/image';
	import { resolve } from '$app/paths';
	import { blurBehind } from '#lib/blur.js';
	import { fadeIn } from '#lib/fade-in.js';
	import { localized } from '#lib/localized.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	type Album = {
		slug: string;
		name: string;
		nameEn: string | null;
		description: string | null;
		descriptionEn: string | null;
		date: string | null;
		photos: number;
		coverUrl: string | null;
		/** A few pixels of the cover, to show until it is here. */
		coverBlurUrl: string | null;
		logoUrl: string | null;
	};

	/** `first`: the card is on screen as soon as the page opens, so its pictures load at once. */
	let { album, first = false }: { album: Album; first?: boolean } = $props();

	const locale = getLocale() === 'th' ? 'th-TH' : 'en-GB';
	const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
	const numberFormat = new Intl.NumberFormat(locale);

	const description = $derived(localized(album.description, album.descriptionEn));
	const details = $derived([
		...(album.date ? [dateFormat.format(new Date(album.date))] : []),
		m.album_photos({ count: album.photos, text: numberFormat.format(album.photos) })
	]);
</script>

<a
	href={resolve('/album/[album]', { album: album.slug })}
	class="group flex min-w-0 flex-col gap-3 rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
>
	<div
		class="relative flex aspect-3/2 items-center justify-center overflow-hidden rounded-2xl bg-muted"
		style={blurBehind(album.coverBlurUrl)}
	>
		{#if album.coverUrl}
			<img
				src={album.coverUrl}
				alt=""
				loading={first ? 'eager' : 'lazy'}
				fetchpriority={first ? 'high' : 'auto'}
				{@attach !first && fadeIn}
				class="size-full object-cover transition duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
			/>
		{:else}
			<ImageIcon class="size-8 text-muted-foreground" />
		{/if}
		{#if album.logoUrl}
			<!-- Always white behind it: a logo can have any colour, and so can the picture.
			     Its corner follows the cover's: the same curve, less the gap between them. -->
			<img
				src={album.logoUrl}
				alt=""
				loading={first ? 'eager' : 'lazy'}
				class="absolute bottom-2 left-2 h-13 max-w-3/5 rounded-[calc(var(--radius-2xl)-0.5rem)] bg-white object-contain p-1.5 shadow-sm"
			/>
		{/if}
	</div>
	<div class="flex flex-col gap-1 px-1">
		<h2 class="line-clamp-2 text-lg leading-snug font-medium">
			{localized(album.name, album.nameEn)}
		</h2>
		{#if description}
			<p class="line-clamp-2 text-sm leading-relaxed">{description}</p>
		{/if}
		<p class="flex flex-wrap gap-x-1 text-sm text-muted-foreground">
			{#each details as detail, index (index)}
				<span>{index ? '· ' : ''}{detail}</span>
			{/each}
		</p>
	</div>
</a>
