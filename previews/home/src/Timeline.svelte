<script lang="ts">
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { albums, categories, photoUrl, search } from './albums';
	import { i18n } from './i18n.svelte';
	import NoResults from './NoResults.svelte';
	import SearchBox from './SearchBox.svelte';

	let query = $state('');
	const groups = $derived([
		...Map.groupBy(search(albums, query), (album) => album.date.slice(0, 7))
	]);

	let scrolledTo = $state('');
	const active = $derived(
		groups.some(([month]) => month === scrolledTo) ? scrolledTo : groups[0]?.[0]
	);
	let strip = $state<HTMLElement>();

	function onscroll() {
		const sections = [...document.querySelectorAll<HTMLElement>('[data-month]')];
		const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
		const passed = sections.filter((section) => section.getBoundingClientRect().top < 160);
		const section = atEnd ? sections.at(-1) : (passed.at(-1) ?? sections[0]);
		const month = section?.dataset.month ?? '';
		if (month === scrolledTo) return;
		scrolledTo = month;
		const button = strip?.querySelector<HTMLElement>(`[data-jump="${month}"]`);
		if (strip && button)
			strip.scrollTo({ left: button.offsetLeft - strip.clientWidth / 2 + button.offsetWidth / 2 });
	}

	const jump = (month: string) =>
		document.querySelector(`[data-month="${month}"]`)?.scrollIntoView();
</script>

<svelte:window {onscroll} />

<div class="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
	<h1 class="text-2xl font-semibold">{i18n.t.albums}</h1>
	<SearchBox bind:value={query} />
</div>

{#if groups.length}
	<div class="lg:grid lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-10">
		<nav
			aria-label={i18n.t.months}
			class="sticky top-0 z-10 -mx-4 bg-background sm:-mx-6 lg:top-6 lg:mx-0 lg:self-start"
		>
			<div
				bind:this={strip}
				class="scroll-row relative flex gap-1 border-b px-4 py-2 sm:px-6 lg:flex-col lg:border-0 lg:p-1"
			>
				{#each groups as [month, items], index (month)}
					{#if index === 0 || groups[index - 1][0].slice(0, 4) !== month.slice(0, 4)}
						<p class="flex shrink-0 items-center px-2 text-sm font-semibold lg:px-3 lg:pb-1">
							{i18n.year(month)}
						</p>
					{/if}
					<Button
						variant={month === active ? 'secondary' : 'ghost'}
						size="lg"
						data-jump={month}
						aria-current={month === active ? 'true' : undefined}
						class="lg:h-9 lg:w-full lg:justify-between lg:px-3"
						onclick={() => jump(month)}
					>
						<span class="lg:hidden">{i18n.shortMonth(month)}</span>
						<span class="hidden lg:inline">{i18n.month(month)}</span>
						<span class="hidden text-muted-foreground lg:inline">{items.length}</span>
					</Button>
				{/each}
			</div>
		</nav>

		<div class="flex flex-col gap-10 pt-6 lg:pt-0">
			{#each groups as [month, items] (month)}
				<section data-month={month} class="scroll-mt-20 lg:scroll-mt-6">
					<h2 class="pb-1 text-lg font-semibold">{i18n.month(month)} {i18n.year(month)}</h2>
					<ul class="divide-y">
						{#each items as album (album.slug)}
							<li>
								<a
									href="/album/{album.slug}"
									data-sample
									class="group grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 gap-y-3 rounded-lg py-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:grid-cols-[3.5rem_minmax(0,1fr)]"
								>
									<div class="flex flex-col items-center">
										<span class="text-2xl leading-tight font-semibold tabular-nums">
											{i18n.day(album)}
										</span>
										<span class="text-sm text-muted-foreground">{i18n.weekday(album)}</span>
									</div>
									<div class="flex items-start justify-between gap-3">
										<div class="flex min-w-0 flex-col gap-0.5">
											<h3
												class="text-base leading-snug font-medium group-hover:underline sm:text-lg"
											>
												{album.name}
											</h3>
											<p class="text-sm text-muted-foreground">{i18n.photos(album)}</p>
										</div>
										<Badge variant="secondary" class="mt-1">
											{categories[album.category][i18n.lang]}
										</Badge>
									</div>
									<div
										class="col-span-2 grid grid-cols-3 gap-1.5 sm:col-span-1 sm:col-start-2 sm:grid-cols-4"
									>
										{#each [0, 1, 2, 3] as shot (shot)}
											<img
												src={photoUrl(album, shot)}
												alt=""
												class={[
													'aspect-3/2 w-full rounded-lg bg-muted object-cover',
													shot === 3 && 'max-sm:hidden'
												]}
											/>
										{/each}
									</div>
								</a>
							</li>
						{/each}
					</ul>
				</section>
			{/each}
		</div>
	</div>
{:else}
	<NoResults onreset={() => (query = '')} />
{/if}
