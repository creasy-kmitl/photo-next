<script lang="ts">
	import type { ClassValue } from 'svelte/elements';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { studioSections } from './sections';

	/** Beside the page, and on phones a row above it. `waiting`: how many wait for an answer. `path`: the page that is open or on its way. */
	type Props = { waiting: { requests: number; appeals: number }; path: string; class?: ClassValue };
	let { waiting, path: at, class: className }: Props = $props();
	const counts = $derived<Record<string, number>>({
		'/studio/requests': waiting.requests,
		'/studio/appeals': waiting.appeals
	});
	const current = $derived(studioSections.find(({ path }) => `${at}/`.startsWith(`${path}/`)));
</script>

<nav
	aria-label={m.studio()}
	class={['shrink-0 max-md:overflow-x-auto max-md:border-b md:border-r', className]}
>
	<ul class="flex gap-1 p-2 md:w-24 md:flex-col">
		{#each studioSections as section (section.path)}
			<li class="shrink-0">
				<!-- eslint-disable svelte/no-navigation-without-resolve -- the paths start at the root -->
				<a
					href={section.path}
					{@attach (link: HTMLAnchorElement) => {
						if (current === section) link.scrollIntoView({ block: 'nearest', inline: 'center' });
					}}
					aria-current={current === section ? 'page' : undefined}
					class="relative flex items-center gap-1.5 rounded-xl px-3 py-2 text-center text-sm text-muted-foreground outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:bg-muted aria-[current]:font-medium aria-[current]:text-foreground md:flex-col md:px-1 md:py-2.5 md:text-xs"
				>
					<section.icon class="size-4 md:size-5" />
					{section.name()}
					{#if counts[section.path]}
						<Badge class="tabular-nums md:absolute md:top-1 md:right-3 md:h-4 md:px-1.5">
							{counts[section.path]}
						</Badge>
					{/if}
				</a>
			</li>
		{/each}
	</ul>
</nav>
