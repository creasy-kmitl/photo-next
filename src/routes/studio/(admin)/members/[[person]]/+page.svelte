<script lang="ts">
	import PeoplePage from '#lib/components/studio-admin/people-page.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const { list, person, query, filter, page } = $derived(data);
</script>

<PeoplePage at="members" {list} {person} {query} {filter} {page} />
