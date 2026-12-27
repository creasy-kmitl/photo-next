<script lang="ts">
	import UnwrittenPage from '#lib/components/unwritten-page.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<UnwrittenPage title={m.privacy_title()} user={data.user} />
