<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { i18n } from './i18n.svelte';
	import Latest from './Latest.svelte';
	import Shelves from './Shelves.svelte';
	import Timeline from './Timeline.svelte';

	const options = [
		{ id: 'latest', label: 'ล่าสุด', page: Latest },
		{ id: 'date', label: 'ตามวันที่', page: Timeline },
		{ id: 'category', label: 'ตามหมวด', page: Shelves }
	];

	let hash = $state(location.hash.slice(1));
	const current = $derived(options.find((option) => option.id === hash) ?? options[0]);
	let notice = $state(false);
	let timer: ReturnType<typeof setTimeout>;

	// Album pages do not exist in this preview, so say so instead of leaving a dead link.
	function onclick(event: MouseEvent) {
		if (!(event.target as Element).closest('a[data-sample]')) return;
		event.preventDefault();
		notice = true;
		clearTimeout(timer);
		timer = setTimeout(() => (notice = false), 2500);
	}

	function onhashchange() {
		hash = location.hash.slice(1);
		scrollTo({ top: 0, behavior: 'instant' });
	}
</script>

<svelte:window {onhashchange} />
<svelte:document {onclick} />

<div class="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 sm:px-6">
	<header class="flex h-16 shrink-0 items-center justify-between gap-3">
		<p class="font-semibold">CreasyPhoto NEXT</p>
		<div class="flex items-center gap-1">
			<Button variant="ghost" size="sm" aria-label={i18n.t.switchLabel} onclick={i18n.toggle}>
				{i18n.t.switchTo}
			</Button>
			<Button size="sm" href="#login" data-sample>{i18n.t.login}</Button>
		</div>
	</header>
	<main lang={i18n.lang} class="flex-1 pt-2 pb-16">
		<current.page />
	</main>
	<footer class="border-t py-6 pb-32 text-sm text-muted-foreground">
		{i18n.t.footer} · {i18n.t.sample}
	</footer>
</div>

<nav
	aria-label="เลือกแบบตัวอย่าง"
	class="fixed inset-x-0 bottom-4 z-50 mx-auto flex w-fit flex-col items-center gap-1 rounded-3xl bg-foreground p-1.5 text-sm text-background shadow-lg"
>
	<p role="status" class={notice ? 'px-3 pt-1' : 'sr-only'}>
		{notice ? 'ตัวอย่างนี้ยังไม่มีหน้าถัดไป' : ''}
	</p>
	<div class="flex">
		{#each options as option, index (option.id)}
			<a
				href="#{option.id}"
				aria-current={option === current ? 'page' : undefined}
				class="flex h-10 items-center rounded-full px-3 font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring aria-[current=page]:bg-background aria-[current=page]:text-foreground sm:px-4"
			>
				{index + 1}. {option.label}
			</a>
		{/each}
	</div>
</nav>
