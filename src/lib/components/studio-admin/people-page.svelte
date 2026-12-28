<script lang="ts">
	import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
	import SearchIcon from '@lucide/svelte/icons/search';
	import UsersIcon from '@lucide/svelte/icons/users';
	import XIcon from '@lucide/svelte/icons/x';
	import { goto, invalidateAll } from '$app/navigation';
	import { navigating, page as current } from '$app/state';
	import Pagination from '#lib/components/pagination.svelte';
	import RowSkeletons from '#lib/components/row-skeletons.svelte';
	import PersonAvatar from '#lib/components/person-avatar.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as InputGroup from '#lib/components/ui/input-group/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import PersonDetails from './person-details.svelte';
	import { roleName } from './roles';
	import ShortMessage from './short-message.svelte';
	import { pageTitle } from '#lib/site-name.js';
	import { atOnce, longWait } from '#lib/slow-navigation.svelte.js';
	import type { PeopleList, Person } from './types';

	/** A list of people, and the open one beside it. On phones one of the two. */
	type Props = {
		at: 'members' | 'appeals';
		list: PeopleList;
		person: Person | null;
		query: string;
		filter: string;
		page: number;
	};
	let { at, list, person, query, filter, page }: Props = $props();

	const filters = [
		{ id: 'all', name: m.people_all },
		{ id: 'team', name: m.people_team },
		{ id: 'suspended', name: m.people_suspended }
	];
	/** A person who is on their way. The rest of the page stays. */
	const next = $derived.by(() => {
		const { to } = navigating;
		const id = to?.route.id === current.route.id ? to?.params?.person : undefined;
		return id === person?.id ? undefined : id;
	});
	const waiting = longWait(() => next !== undefined, atOnce);
	const open = $derived((waiting.current && next) || person?.id);
	const title = $derived(at === 'members' ? m.studio_members() : m.studio_appeals());

	type Place = { person?: string; query?: string; filter?: string; page?: number };
	function address(place: Place) {
		const next = { query, filter, page, ...place };
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- only used to write the address
		const search = new URLSearchParams();
		if (next.query) search.set('q', next.query);
		if (next.filter !== 'all' && at === 'members') search.set('show', next.filter);
		if (next.page > 1) search.set('page', String(next.page));
		return `/studio/${at}${place.person ? `/${place.person}` : ''}${search.size ? `?${search}` : ''}`;
	}
	const show = (place: Place) =>
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
		void goto(address({ person: person?.id, page: 1, ...place }), { replace: true, reset: false });

	let typed = $derived(query);
	let input = $state<HTMLInputElement | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;
	function search(delay: number) {
		clearTimeout(timer);
		timer = setTimeout(() => typed.trim() !== query && show({ query: typed.trim() }), delay);
	}
	/** Another page or search starts at the top. */
	const fromTop = (rows: HTMLElement) => {
		void list.people[0]?.id;
		void page;
		rows.scrollTop = 0;
	};

	let message = $state<{ say: (text: string, ok?: boolean) => void }>();
	async function done(text: string, ok: boolean) {
		message?.say(text, ok);
		await invalidateAll();
	}
</script>

<svelte:head>
	<title>{pageTitle(person?.name, title)}</title>
</svelte:head>

<nav
	aria-label={title}
	class={['flex min-h-0 flex-col max-md:flex-1 md:w-80 md:border-r', open && 'max-md:hidden']}
>
	{#if at === 'members'}
		<div class="flex flex-col gap-3 p-3">
			<form
				role="search"
				onsubmit={(event) => {
					event.preventDefault();
					search(0);
				}}
			>
				<InputGroup.Root>
					<InputGroup.Addon><SearchIcon /></InputGroup.Addon>
					<!-- 16px on phones, or Safari zooms in. -->
					<InputGroup.Input
						bind:ref={input}
						bind:value={typed}
						oninput={() => search(250)}
						maxlength={100}
						autocomplete="off"
						enterkeyhint="search"
						class="text-base md:text-sm"
						placeholder={m.people_search()}
						aria-label={m.people_search()}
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
			</form>
			<ToggleGroup.Root
				type="single"
				variant="outline"
				size="sm"
				class="w-full"
				aria-label={m.people_show()}
				bind:value={() => filter, (next) => next && show({ filter: next })}
			>
				{#each filters as { id, name } (id)}
					<ToggleGroup.Item value={id} class="flex-1">{name()}</ToggleGroup.Item>
				{/each}
			</ToggleGroup.Root>
		</div>
	{/if}
	<ul class="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-2" {@attach fromTop}>
		{#each list.people as one (one.id)}
			<li>
				<!-- eslint-disable svelte/no-navigation-without-resolve -- address() starts at the root -->
				<a
					href={address({ person: one.id })}
					aria-current={one.id === open ? 'page' : undefined}
					class="flex items-center gap-3 rounded-xl p-2 outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:bg-muted"
				>
					<PersonAvatar person={one} class="size-10" />
					<span class="min-w-0 flex-1">
						<span class="block truncate text-sm font-medium">
							{one.name || m.person_no_name()}
						</span>
						{#if one.username}
							<span class="block truncate text-xs text-muted-foreground">@{one.username}</span>
						{/if}
					</span>
					{#if at === 'members' && one.suspended}
						<Badge variant="destructive">{m.people_suspended()}</Badge>
					{:else if one.role !== 'user'}
						<Badge variant="outline">{roleName[one.role]()}</Badge>
					{/if}
				</a>
			</li>
		{:else}
			<li class="px-4 py-10 text-center text-sm text-muted-foreground">
				{at === 'appeals' ? m.people_no_appeals() : m.people_none()}
			</li>
		{/each}
	</ul>
	{#if list.pages > 1}
		<div class="border-t py-1">
			<Pagination
				{page}
				pages={list.pages}
				address={(page: number) => address({ page, person: person?.id })}
				small
			/>
		</div>
	{/if}
</nav>
<main class={['min-h-0 min-w-0 flex-1 overflow-y-auto', !open && 'max-md:hidden']}>
	{#if waiting.current}
		<div class="mx-auto max-w-xl p-4 md:p-8"><RowSkeletons count={5} /></div>
	{:else if person}
		<div class="mx-auto max-w-xl p-4 md:p-8">
			<Button
				variant="ghost"
				size="icon"
				class="mb-2 -ml-2 md:hidden"
				aria-label={m.people_back()}
				href={address({})}
			>
				<ArrowLeftIcon />
			</Button>
			{#key person.id}<PersonDetails {person} ondone={done} />{/key}
		</div>
	{:else if list.people.length}
		<Empty.Root class="h-full">
			<Empty.Header>
				<Empty.Media variant="icon"><UsersIcon /></Empty.Media>
				<Empty.Title>{m.people_pick()}</Empty.Title>
			</Empty.Header>
		</Empty.Root>
	{/if}
</main>
<ShortMessage bind:this={message} />
