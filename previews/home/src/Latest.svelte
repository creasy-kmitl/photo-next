<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import AlbumCard from './AlbumCard.svelte';
	import { albums, categories, search } from './albums';
	import crew from './art/crew.svg?inline';
	import storyDay from './art/story-day.svg?inline';
	import storyNight from './art/story-night.svg?inline';
	import { i18n } from './i18n.svelte';
	import NoResults from './NoResults.svelte';
	import SearchBox from './SearchBox.svelte';

	const pageSize = 13;
	let query = $state('');
	let category = $state('all');
	let limit = $state(pageSize);

	const found = $derived(
		search(albums, query).filter((album) => category === 'all' || album.category === category)
	);
	const filtered = $derived(query.trim() !== '' || category !== 'all');
	const shown = $derived(filtered ? found : found.slice(0, limit));
</script>

<div class="flex flex-col gap-5">
	<!-- The characters fill space beside the heading and stand on what comes next, so albums stay near the top. -->
	<div class="relative flex flex-col gap-5">
		<div
			class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:justify-start lg:gap-6"
		>
			<div class="flex items-end justify-between sm:gap-5">
				<h1 class="pb-1 text-2xl font-semibold sm:pb-0">{i18n.t.albums}</h1>
				<img
					src={crew}
					alt=""
					class="-mt-2 -mb-3 h-16 w-auto sm:my-0 lg:absolute lg:right-0 lg:-bottom-5 lg:h-32"
				/>
			</div>
			<SearchBox bind:value={query} />
		</div>

		<div class="scroll-row -mx-4 px-4 py-1 sm:mx-0 sm:px-0.5 lg:mr-88">
			<!-- Pressing the chosen category again returns to all albums. -->
			<ToggleGroup.Root
				type="single"
				variant="outline"
				size="lg"
				spacing={2}
				aria-label={i18n.t.category}
				bind:value={() => category, (value) => (category = value || 'all')}
			>
				<ToggleGroup.Item value="all">{i18n.t.all}</ToggleGroup.Item>
				{#each Object.entries(categories) as [id, name] (id)}
					<ToggleGroup.Item value={id}>{name[i18n.lang]}</ToggleGroup.Item>
				{/each}
			</ToggleGroup.Root>
		</div>
	</div>

	{#if shown.length}
		<div class="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-4">
			{#each shown as album, index (album.slug)}
				{const large = $derived(index === 0 && !filtered)}
				<AlbumCard {album} {large} class={large ? 'col-span-2 lg:row-span-2' : ''} />
			{/each}
		</div>
	{:else}
		<NoResults onreset={() => ((query = ''), (category = 'all'))} />
	{/if}

	{#if shown.length < found.length}
		<Button variant="outline" size="lg" class="mt-4 self-center" onclick={() => (limit += 12)}>
			{i18n.t.more}
		</Button>
	{/if}

	{#if shown.length}
		<div class="mt-6 overflow-hidden rounded-2xl">
			<img src={storyDay} alt={i18n.t.story} class="h-auto w-full dark:hidden" />
			<img src={storyNight} alt={i18n.t.story} class="hidden h-auto w-full dark:block" />
		</div>
	{/if}
</div>
