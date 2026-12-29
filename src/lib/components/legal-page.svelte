<script lang="ts">
	import { page } from '$app/state';
	import PageHead from '#lib/components/page-head.svelte';
	import SiteFooter from '#lib/components/site-footer.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import { contactEmail, type LegalSection } from '#lib/legal.js';
	import type { Me } from '#lib/me.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	type Props = {
		title: string;
		/** YYYY-MM-DD */
		updated: string;
		intro: string;
		sections: LegalSection[];
		user: Me | null;
	};
	let { title, updated, intro, sections, user }: Props = $props();

	const date = $derived(
		new Intl.DateTimeFormat(getLocale(), { dateStyle: 'long', timeZone: 'UTC' }).format(
			new Date(updated)
		)
	);
</script>

{#snippet withContact(text: string)}
	{#each text.split(contactEmail) as part, index (index)}
		{#if index}<a
				href="mailto:{contactEmail}"
				class="rounded-sm underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				{contactEmail}
			</a>{/if}{part}
	{/each}
{/snippet}

<PageHead {title} description={intro} path={page.url.pathname} />

<div class="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 sm:px-6">
	<SiteHeader {user} />
	<main class="w-full max-w-2xl flex-1 pt-4 pb-16 md:pt-8">
		<h1 class="text-2xl font-semibold">{title}</h1>
		<p class="mt-2 text-sm text-muted-foreground">
			{m.legal_updated({ date })}
		</p>
		<div class="mt-6 flex flex-col gap-10 font-reading leading-relaxed">
			<p>{intro}</p>
			{#each sections as { id, title, text = [], points = [] } (title)}
				<section {id} class="flex scroll-mt-20 flex-col gap-3">
					<h2 class="font-sans text-lg font-semibold">{title}</h2>
					{#each text as paragraph (paragraph)}
						<p>{@render withContact(paragraph)}</p>
					{/each}
					{#if points.length}
						<ul class="flex list-disc flex-col gap-2 pl-5 marker:text-muted-foreground">
							{#each points as point (point)}
								<li>
									{#if typeof point === 'string'}
										{@render withContact(point)}
									{:else}
										<strong class="font-semibold">{point.name}</strong>
										{point.text}
									{/if}
								</li>
							{/each}
						</ul>
					{/if}
				</section>
			{/each}
		</div>
	</main>
	<SiteFooter {user} />
</div>
