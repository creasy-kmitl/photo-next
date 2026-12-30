<script lang="ts">
	import SiteFooter from '#lib/components/site-footer.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import RowSkeletons from '#lib/components/row-skeletons.svelte';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import type { Me } from '#lib/me.js';

	/**
	 * Stands in for a page that the server has to allow first, in the shape of that page.
	 * `route`: the ID of the route that is on its way.
	 */
	let { route, user }: { route: string; user: Me | null } = $props();
</script>

{#if route.startsWith('/studio')}
	<div class="flex h-dvh flex-col">
		<div class="border-b px-4"><SiteHeader {user} /></div>
		<div class="flex min-h-0 flex-1 overflow-hidden max-md:flex-col">
			{#if user?.role === 'admin' || user?.role === 'super_admin'}
				<!-- Their menu. -->
				<div class="flex shrink-0 gap-2 border-b p-2 md:w-24 md:flex-col md:border-r md:border-b-0">
					{#each [1, 2, 3, 4, 5, 6] as item (item)}
						<Skeleton class="h-9 w-24 shrink-0 md:h-14 md:w-full" />
					{/each}
				</div>
			{/if}
			<div class="w-full p-3 md:w-80 md:border-r"><RowSkeletons count={10} /></div>
		</div>
	</div>
{:else}
	<div class="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 sm:px-6">
		<SiteHeader {user} />
		{#if route === '/login'}
			<main class="flex flex-1 flex-col items-center justify-center pt-2 pb-10 sm:py-12">
				<div
					class="flex w-full max-w-md flex-col overflow-hidden rounded-2xl border lg:max-w-4xl lg:flex-row"
				>
					<Skeleton class="aspect-video w-full rounded-none lg:aspect-8/9 lg:w-1/2" />
					<div class="flex flex-1 flex-col justify-center gap-4 p-6">
						<Skeleton class="h-7 w-32" />
						<Skeleton class="h-5 w-3/4" />
						<Skeleton class="mt-2 h-10 w-full lg:h-5" />
						<Skeleton class="h-10 w-full" />
						<Skeleton class="h-10 w-full" />
						<Skeleton class="mt-9 h-10 w-full" />
					</div>
				</div>
			</main>
		{:else}
			<main class="flex-1 pt-4 pb-12 md:pt-8">
				<Skeleton class="h-8 w-40" />
				<div class="mt-4 grid gap-x-12 gap-y-6 md:mt-6 md:grid-cols-[14rem_minmax(0,1fr)]">
					<div class="flex flex-col gap-2">
						{#each [1, 2, 3, 4] as row (row)}
							<Skeleton class="h-12 w-full md:h-10" />
						{/each}
					</div>
					<div class="max-w-xl max-md:hidden"><RowSkeletons count={4} /></div>
				</div>
			</main>
		{/if}
		<SiteFooter {user} />
	</div>
{/if}
