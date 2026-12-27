<script lang="ts">
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import { Button } from '#lib/components/ui/button/index.js';
	import { pageNumbers } from '#lib/page-numbers.js';
	import { m } from '#lib/paraglide/messages.js';

	/** `small`: no numbers to press, for a narrow place. */
	type Props = {
		page: number;
		pages: number;
		address: (page: number) => string;
		small?: boolean;
	};
	let { page, pages, address, small = false }: Props = $props();
</script>

<nav aria-label={m.pages()} class="flex items-center justify-center gap-1">
	<Button
		href={address(page - 1)}
		disabled={page <= 1}
		variant="ghost"
		size="icon-lg"
		class="aria-disabled:pointer-events-none aria-disabled:opacity-40"
		aria-label={m.pages_previous()}
	>
		<ChevronLeftIcon />
	</Button>
	<!-- Seven numbers do not fit on a phone. -->
	<span class={['px-3 text-sm', !small && 'sm:hidden']}>{m.pages_current({ page, pages })}</span>
	<ol class={['hidden items-center gap-1', !small && 'sm:flex']}>
		{#each pageNumbers(page, pages) as number, index (number ?? `gap-${index}`)}
			<li>
				{#if number}
					<Button
						href={address(number)}
						variant="ghost"
						size="icon-lg"
						class="tabular-nums aria-[current]:bg-foreground aria-[current]:text-background"
						aria-label={m.pages_go({ page: number })}
						aria-current={number === page ? 'page' : undefined}
					>
						{number}
					</Button>
				{:else}
					<span class="flex w-10 justify-center text-muted-foreground" aria-hidden="true">…</span>
				{/if}
			</li>
		{/each}
	</ol>
	<Button
		href={address(page + 1)}
		disabled={page >= pages}
		variant="ghost"
		size="icon-lg"
		class="aria-disabled:pointer-events-none aria-disabled:opacity-40"
		aria-label={m.pages_next()}
	>
		<ChevronRightIcon />
	</Button>
</nav>
