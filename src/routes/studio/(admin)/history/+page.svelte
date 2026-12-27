<script lang="ts">
	import { resolve } from '$app/paths';
	import Pagination from '#lib/components/pagination.svelte';
	import HistoryEntries from '#lib/components/studio-admin/history-entries.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { pageTitle } from '#lib/site-name.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{pageTitle(m.studio_history())}</title>
</svelte:head>

<main class="min-h-0 min-w-0 flex-1 overflow-y-auto">
	<div class="mx-auto max-w-3xl p-4 md:p-8">
		<h1 class="pb-6 text-xl font-semibold">{m.studio_history()}</h1>
		<HistoryEntries entries={data.history.entries} named />
		{#if data.history.pages > 1}
			<div class="pt-6">
				<Pagination
					page={data.page}
					pages={data.history.pages}
					address={(page: number) => `${resolve('/studio/(admin)/history')}?page=${page}`}
				/>
			</div>
		{/if}
	</div>
</main>
