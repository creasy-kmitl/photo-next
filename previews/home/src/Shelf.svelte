<script lang="ts">
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import { Button } from '#lib/components/ui/button/index.js';
	import AlbumCard from './AlbumCard.svelte';
	import type { Album } from './albums';
	import { i18n } from './i18n.svelte';

	let {
		title,
		items,
		expanded,
		ontoggle
	}: { title: string; items: Album[]; expanded: boolean; ontoggle: () => void } = $props();

	let row = $state<HTMLElement>();
	let width = $state(0);
	let left = $state(0);
	const overflow = $derived(row && width ? row.scrollWidth - width : 0);

	const move = (direction: number) =>
		row?.scrollBy({ left: direction * width * 0.8, behavior: 'smooth' });
</script>

<section class="flex flex-col gap-3" aria-label={title}>
	<div class="flex min-h-9 items-center justify-between gap-3">
		<h2 class="text-lg font-semibold">
			{title}
			<span class="pl-1 text-sm font-normal text-muted-foreground">
				{i18n.t.albumCount(items.length)}
			</span>
		</h2>
		<div class="flex items-center gap-1">
			{#if !expanded && overflow > 4}
				<Button
					variant="outline"
					size="icon-sm"
					class="max-sm:hidden"
					aria-label="{i18n.t.previous}: {title}"
					disabled={left < 4}
					onclick={() => move(-1)}
				>
					<ChevronLeftIcon />
				</Button>
				<Button
					variant="outline"
					size="icon-sm"
					class="max-sm:hidden"
					aria-label="{i18n.t.next}: {title}"
					disabled={left > overflow - 4}
					onclick={() => move(1)}
				>
					<ChevronRightIcon />
				</Button>
			{/if}
			{#if expanded || overflow > 4}
				<Button variant="ghost" size="sm" aria-expanded={expanded} onclick={ontoggle}>
					{expanded ? i18n.t.seeLess : i18n.t.seeAll}
				</Button>
			{/if}
		</div>
	</div>

	{#if expanded}
		<div class="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 lg:grid-cols-4">
			{#each items as album (album.slug)}<AlbumCard {album} />{/each}
		</div>
	{:else}
		<div
			bind:this={row}
			bind:clientWidth={width}
			onscroll={() => (left = row?.scrollLeft ?? 0)}
			class="scroll-row -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 px-4 sm:-mx-1 sm:scroll-px-1 sm:gap-5 sm:px-1"
		>
			{#each items as album (album.slug)}
				<AlbumCard
					{album}
					class="w-[68%] shrink-0 snap-start sm:w-[38%] lg:w-[calc((100%-2.5rem)/3)]"
				/>
			{/each}
		</div>
	{/if}
</section>
