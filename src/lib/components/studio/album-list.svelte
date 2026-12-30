<script lang="ts">
	import ImageIcon from '@lucide/svelte/icons/image';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import SearchIcon from '@lucide/svelte/icons/search';
	import XIcon from '@lucide/svelte/icons/x';
	import Pagination from '#lib/components/pagination.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as InputGroup from '#lib/components/ui/input-group/index.js';
	import { localized } from '#lib/localized.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { Dragging } from './dragging.svelte';
	import { showDate, showNumber } from './format';
	import type { AlbumList } from './types';
	import { visibilityOf } from './visibility';

	type Props = {
		list: AlbumList;
		query: string;
		page: number;
		/** ID of the open album. */
		open?: string;
		canCreate: boolean;
		/** A new album is being made. */
		making: boolean;
		dragging: Dragging;
		address: (place: { album?: string; page?: number }) => string;
		onsearch: (query: string) => void;
		oncreate: () => void;
		class?: string | false;
	};
	let {
		list,
		query,
		page,
		open,
		canCreate,
		making,
		dragging,
		address,
		onsearch,
		oncreate,
		class: className
	}: Props = $props();

	let typed = $derived(query);
	let input = $state<HTMLInputElement | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;
	function search(delay: number) {
		clearTimeout(timer);
		timer = setTimeout(() => typed.trim() !== query && onsearch(typed.trim()), delay);
	}
	/** Another page or search starts at the top. */
	const fromTop = (rows: HTMLElement) => {
		void list.albums[0]?.id;
		void page;
		rows.scrollTop = 0;
	};
</script>

<nav aria-label={m.studio_all_albums()} class={['flex min-h-0 flex-col', className]}>
	<form
		role="search"
		class="flex gap-2 p-3"
		onsubmit={(event) => {
			event.preventDefault();
			search(0);
		}}
	>
		<InputGroup.Root class="min-w-0 flex-1">
			<InputGroup.Addon><SearchIcon /></InputGroup.Addon>
			<!-- 16px on phones, or Safari zooms in. -->
			<InputGroup.Input
				bind:ref={input}
				bind:value={typed}
				oninput={() => search(250)}
				name="q"
				maxlength={100}
				autocomplete="off"
				enterkeyhint="search"
				class="text-base md:text-sm"
				placeholder={m.search()}
				aria-label={m.albums_search()}
			/>
			{#if typed}
				<InputGroup.Addon align="inline-end">
					<InputGroup.Button
						size="icon-xs"
						aria-label={m.albums_search_clear()}
						onclick={() => {
							typed = '';
							search(0);
							input?.focus();
						}}
					>
						<XIcon />
					</InputGroup.Button>
				</InputGroup.Addon>
			{/if}
		</InputGroup.Root>
		{#if canCreate}
			<Button onclick={oncreate} disabled={making}>
				<PlusIcon data-icon="inline-start" />
				{m.studio_create()}
			</Button>
		{/if}
	</form>
	<ul class="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2 pb-3" {@attach fromTop}>
		{#each list.albums as album (album.id)}
			{const visibility = $derived(visibilityOf(album.visibility))}
			<li>
				<!-- eslint-disable svelte/no-navigation-without-resolve -- the page makes the address -->
				<a
					href={address({ album: album.id })}
					data-drop="album:{album.id}"
					aria-current={album.id === open ? 'page' : undefined}
					class={[
						'flex items-center gap-3 rounded-xl p-2 outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:bg-muted',
						dragging.isOver('album', album.id) && 'bg-muted ring-2 ring-foreground'
					]}
				>
					<span
						class="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-muted"
					>
						{#if album.coverUrl}
							<img
								src={album.coverUrl}
								alt=""
								draggable="false"
								loading="lazy"
								class="size-full object-cover"
							/>
						{:else}
							<ImageIcon class="size-4 text-muted-foreground" />
						{/if}
					</span>
					<span class="min-w-0 flex-1">
						<span class="block truncate text-sm font-medium">
							{localized(album.name, album.nameEn)}
						</span>
						<span class="block truncate text-xs text-muted-foreground tabular-nums">
							{m.album_photos({ count: album.photos, text: showNumber(album.photos) })} · {album.date
								? showDate(album.date)
								: m.studio_no_date()}
						</span>
					</span>
					{#if album.visibility !== 'publish'}
						<visibility.Icon
							class="size-4 shrink-0 text-muted-foreground"
							aria-label={visibility.name()}
						/>
					{/if}
				</a>
			</li>
		{:else}
			<li class="px-4 py-10 text-center text-sm text-muted-foreground">
				{query ? m.albums_not_found() : m.albums_none()}
			</li>
		{/each}
	</ul>
	{#if list.pages > 1}
		<div class="border-t py-1">
			<Pagination {page} pages={list.pages} address={(page: number) => address({ page })} small />
		</div>
	{/if}
</nav>
