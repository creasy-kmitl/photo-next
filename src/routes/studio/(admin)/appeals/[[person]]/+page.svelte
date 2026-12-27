<script lang="ts">
	import PeoplePage from '#lib/components/studio-admin/people-page.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const { list, person, query, filter, page } = $derived(data);
</script>

<PeoplePage at="appeals" {list} {person} {query} {filter} {page} />
