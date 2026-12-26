<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { localized } from '#lib/localized.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	type Named = { slug: string; name: string; nameEn: string | null };
	type Album = {
		name: string;
		nameEn: string | null;
		description: string | null;
		descriptionEn: string | null;
		date: string | null;
		photos: number;
		logoUrl: string | null;
		category: Named | null;
		tags: Named[];
	};

	/** The buttons are at the right, and below the rest on phones. */
	let { album, buttons }: { album: Album; buttons: Snippet } = $props();

	const locale = getLocale() === 'th' ? 'th-TH' : 'en-GB';
	const date = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' });
	const number = new Intl.NumberFormat(locale);
	const description = $derived(localized(album.description, album.descriptionEn));
	const details = $derived([
		...(album.date ? [date.format(new Date(album.date))] : []),
		m.album_photos({ count: album.photos, text: number.format(album.photos) })
	]);
</script>

<div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
	<div class="flex min-w-0 flex-col gap-4">
		<div class="flex items-center gap-4">
			{#if album.logoUrl}
				<!-- Always white behind it, as on the album's card. -->
				<img
					src={album.logoUrl}
					alt=""
					class="h-16 max-w-2/5 shrink-0 self-start rounded-xl border bg-white object-contain p-2 sm:h-20"
				/>
			{/if}
			<div class="flex min-w-0 flex-col gap-1">
				<h1 class="text-2xl leading-snug font-semibold text-balance sm:text-3xl">
					{localized(album.name, album.nameEn)}
				</h1>
				<p class="flex flex-wrap gap-x-1 text-sm text-muted-foreground">
					{#each details as detail, index (index)}
						<span>{index ? '· ' : ''}{detail}</span>
					{/each}
				</p>
			</div>
		</div>
		{#if description}
			<p class="max-w-2xl leading-relaxed text-pretty">{description}</p>
		{/if}
		{#if album.category || album.tags.length}
			<div class="flex flex-wrap gap-2">
				{#if album.category}
					<Badge
						href="{resolve('/')}?category={album.category.slug}"
						variant="secondary"
						class="h-6"
					>
						{localized(album.category.name, album.category.nameEn)}
					</Badge>
				{/if}
				{#each album.tags as tag (tag.slug)}
					{const name = $derived(localized(tag.name, tag.nameEn))}
					<Badge
						href="{resolve('/')}?q={encodeURIComponent(name)}"
						variant="outline"
						class="h-6 bg-transparent"
					>
						{name}
					</Badge>
				{/each}
			</div>
		{/if}
	</div>
	{@render buttons()}
</div>
