<script lang="ts">
	import SearchIcon from '@lucide/svelte/icons/search';
	import XIcon from '@lucide/svelte/icons/x';
	import { albumSorts, type AlbumSort } from '#lib/album-sort.js';
	import * as InputGroup from '#lib/components/ui/input-group/index.js';
	import { m } from '#lib/paraglide/messages.js';

	type Props = {
		query: string;
		/** The other choices, for a search without JavaScript. */
		filter: { category: string; year?: number; sort: AlbumSort };
		/** Called with how long to wait for more typing, in milliseconds. */
		onsearch: (delay: number) => void;
		input?: HTMLInputElement | null;
		/** For the bar at the top of the page. */
		small?: boolean;
	};
	let {
		query = $bindable(),
		filter,
		onsearch,
		input = $bindable(null),
		small = false
	}: Props = $props();
</script>

<form
	role="search"
	action="/"
	onsubmit={(event) => {
		event.preventDefault();
		onsearch(0);
	}}
>
	{#if filter.category}
		<input type="hidden" name="category" value={filter.category} />
	{/if}
	{#if filter.year}
		<input type="hidden" name="year" value={filter.year} />
	{/if}
	{#if filter.sort !== albumSorts[0]}
		<input type="hidden" name="sort" value={filter.sort} />
	{/if}
	<InputGroup.Root class={small ? 'h-9' : 'h-11'}>
		<InputGroup.Addon><SearchIcon /></InputGroup.Addon>
		<!-- 16px text also when small: Safari on phones zooms in on anything smaller. -->
		<InputGroup.Input
			bind:ref={input}
			bind:value={query}
			oninput={() => onsearch(250)}
			name="q"
			maxlength={100}
			autocomplete="off"
			enterkeyhint="search"
			class={small ? 'text-base sm:text-sm' : 'text-base'}
			placeholder={m.albums_search()}
			aria-label={m.albums_search()}
		/>
		{#if query}
			<InputGroup.Addon align="inline-end">
				<InputGroup.Button
					size="icon-xs"
					aria-label={m.albums_search_clear()}
					onpointerdown={(event: PointerEvent) => event.preventDefault()}
					onclick={() => {
						query = '';
						onsearch(0);
						input?.focus();
					}}
				>
					<XIcon />
				</InputGroup.Button>
			</InputGroup.Addon>
		{/if}
	</InputGroup.Root>
</form>
