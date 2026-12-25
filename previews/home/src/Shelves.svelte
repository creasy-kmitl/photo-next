<script lang="ts">
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import AlbumCard from './AlbumCard.svelte';
	import { albums, categories, search, tags, type CategoryId } from './albums';
	import { i18n } from './i18n.svelte';
	import NoResults from './NoResults.svelte';
	import SearchBox from './SearchBox.svelte';
	import Shelf from './Shelf.svelte';

	let query = $state('');
	let tag = $state('');
	let open = $state<CategoryId>();

	const found = $derived(search(albums, query).filter((album) => !tag || album.tags.includes(tag)));
	const filtered = $derived(query.trim() !== '' || tag !== '');
	const shelves = $derived(
		(Object.keys(categories) as CategoryId[]).map((id) => ({
			id,
			items: albums.filter((album) => album.category === id)
		}))
	);
</script>

<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
	<h1 class="text-2xl font-semibold">{i18n.t.albums}</h1>
	<SearchBox bind:value={query} />
</div>

<div class="scroll-row -mx-4 mt-3 px-4 py-1 sm:mx-0 sm:px-0.5">
	<ToggleGroup.Root
		type="single"
		variant="outline"
		size="lg"
		spacing={2}
		aria-label={i18n.t.tags}
		bind:value={tag}
	>
		{#each tags as { name } (name)}
			<ToggleGroup.Item value={name}>#{name}</ToggleGroup.Item>
		{/each}
	</ToggleGroup.Root>
</div>

<div class="mt-6 flex flex-col gap-10">
	{#if !filtered}
		{#each shelves as { id, items } (id)}
			<Shelf
				title={categories[id][i18n.lang]}
				{items}
				expanded={open === id}
				ontoggle={() => (open = open === id ? undefined : id)}
			/>
		{/each}
	{:else if found.length}
		<div class="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-4">
			{#each found as album (album.slug)}<AlbumCard {album} />{/each}
		</div>
	{:else}
		<NoResults onreset={() => ((query = ''), (tag = ''))} />
	{/if}
</div>
