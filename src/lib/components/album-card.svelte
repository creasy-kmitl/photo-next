<script lang="ts">
	import ImageIcon from '@lucide/svelte/icons/image';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { cn } from '#lib/utils.js';

	type Album = {
		slug: string;
		name: string;
		description: string | null;
		date: string | null;
		photos: number;
		coverUrl: string | null;
		logoUrl: string | null;
	};

	let { album, large = false }: { album: Album; large?: boolean } = $props();

	const locale = getLocale() === 'th' ? 'th-TH' : 'en-GB';
	const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
	const numberFormat = new Intl.NumberFormat(locale);

	const details = $derived([
		...(album.date ? [dateFormat.format(new Date(album.date))] : []),
		m.album_photos({ count: album.photos, text: numberFormat.format(album.photos) })
	]);
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- there is no album page to resolve yet -->
<a
	href="/album/{album.slug}"
	class={cn(
		'group flex min-w-0 flex-col gap-3 rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
		large && 'sm:col-span-2 lg:row-span-2'
	)}
>
	<div
		class={cn(
			'relative flex items-center justify-center overflow-hidden rounded-2xl bg-muted',
			'aspect-3/2',
			large ? 'lg:aspect-auto lg:min-h-0 lg:flex-1' : 'sm:aspect-4/3'
		)}
	>
		{#if album.coverUrl}
			<img
				src={album.coverUrl}
				alt=""
				loading={large ? 'eager' : 'lazy'}
				fetchpriority={large ? 'high' : 'auto'}
				class="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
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
				loading={large ? 'eager' : 'lazy'}
				class={cn(
					'absolute bottom-2 left-2 h-13 max-w-3/5 rounded-[calc(var(--radius-2xl)-0.5rem)] bg-white object-contain p-1.5 shadow-sm',
					large ? 'sm:h-16 sm:p-2' : 'sm:h-11'
				)}
			/>
		{/if}
	</div>
	<div class="flex flex-col gap-1 px-1">
		<h2
			class={cn(
				'line-clamp-2 text-lg leading-snug font-medium',
				large ? 'sm:text-xl sm:font-semibold' : 'sm:text-base'
			)}
		>
			{album.name}
		</h2>
		{#if album.description}
			<p
				class={cn(
					'line-clamp-2 text-sm leading-relaxed',
					large && 'sm:text-base sm:leading-relaxed'
				)}
			>
				{album.description}
			</p>
		{/if}
		<p class="flex flex-wrap gap-x-1 text-sm text-muted-foreground">
			{#each details as detail, index (index)}
				<span>{index ? '· ' : ''}{detail}</span>
			{/each}
		</p>
	</div>
</a>
