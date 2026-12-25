<script lang="ts">
	// Stands in for an album page until albums exist, to check that login returns here.
	import AccountLink from '#lib/components/account-link.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data, params }: PageProps = $props();
</script>

<svelte:head>
	<title>{m.return_check_title({ name: params.name })} · CreasyPhoto NEXT</title>
</svelte:head>

<main class="mx-auto flex max-w-xl flex-col gap-6 px-5 py-10">
	<div class="flex items-center justify-between gap-4">
		<h1 class="text-2xl leading-snug font-semibold">
			{m.return_check_title({ name: params.name })}
		</h1>
		<AccountLink user={data.user} />
	</div>
	<p class="font-reading leading-relaxed text-muted-foreground">{m.return_check_intro()}</p>
</main>
