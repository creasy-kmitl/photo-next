<script lang="ts">
	import { cn } from '#lib/utils.js';
	import { photoUrl, type Album } from './albums';
	import { i18n } from './i18n.svelte';

	let {
		album,
		large = false,
		class: className
	}: { album: Album; large?: boolean; class?: string } = $props();
</script>

<a
	href="/album/{album.slug}"
	data-sample
	class={cn(
		'group flex min-w-0 flex-col gap-2.5 rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
		className
	)}
>
	<div
		class={cn(
			'overflow-hidden rounded-2xl bg-muted',
			large ? 'aspect-3/2 lg:aspect-auto lg:min-h-0 lg:flex-1' : 'aspect-4/3'
		)}
	>
		<img
			src={photoUrl(album)}
			alt=""
			class="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
		/>
	</div>
	<div class="flex flex-col gap-0.5">
		<h3 class={cn('line-clamp-2 leading-snug font-medium', large && 'text-xl font-semibold')}>
			{album.name}
		</h3>
		<p class="text-sm text-muted-foreground">
			<span class="whitespace-nowrap">{i18n.date(album)}</span>
			<span class="whitespace-nowrap">· {i18n.photos(album)}</span>
		</p>
	</div>
</a>
