<script lang="ts">
	import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
	import { goto } from '$app/navigation';
	import Pagination from '#lib/components/pagination.svelte';
	import PersonAvatar from '#lib/components/person-avatar.svelte';
	import RequestDetails from '#lib/components/studio-admin/request-details.svelte';
	import ShortMessage from '#lib/components/studio-admin/short-message.svelte';
	import { showNumber } from '#lib/components/studio/format.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { pageTitle } from '#lib/site-name.js';
	import type { PageProps } from './$types';

	let { data, params }: PageProps = $props();

	const filters = [
		{ id: 'open', name: m.requests_open },
		{ id: 'approved', name: m.requests_approved },
		{ id: 'rejected', name: m.requests_refused }
	];
	const requests = $derived(data.list.requests);
	/** Beside the list there is always one. On phones only the one that was pressed. */
	const open = $derived(requests.find(({ id }) => id === params.request) ?? requests[0]);
	const pressed = $derived(params.request !== undefined);

	function address(place: { request?: string; filter?: string; page?: number }) {
		const { request, filter, page } = { filter: data.filter, page: data.page, ...place };
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- only used to write the address
		const search = new URLSearchParams();
		if (filter !== 'open') search.set('show', filter);
		if (page > 1) search.set('page', String(page));
		return `/studio/requests${request ? `/${request}` : ''}${search.size ? `?${search}` : ''}`;
	}

	let message = $state<{ say: (text: string, ok?: boolean) => void }>();
	async function done(text: string, ok: boolean) {
		message?.say(text, ok);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
		await goto(address({}), { invalidateAll: true, replace: true });
	}
</script>

<svelte:head>
	<title>{pageTitle(m.studio_requests())}</title>
</svelte:head>

<nav
	aria-label={m.studio_requests()}
	class={['flex min-h-0 flex-col max-md:flex-1 md:w-80 md:border-r', pressed && 'max-md:hidden']}
>
	<div class="p-3">
		<ToggleGroup.Root
			type="single"
			variant="outline"
			size="sm"
			class="w-full"
			aria-label={m.people_show()}
			bind:value={
				() => data.filter,
				(filter) =>
					filter &&
					// eslint-disable-next-line svelte/no-navigation-without-resolve -- address() starts at the root
					void goto(address({ filter, page: 1 }), { replace: true, reset: false })
			}
		>
			{#each filters as { id, name } (id)}
				<ToggleGroup.Item value={id} class="flex-1">{name()}</ToggleGroup.Item>
			{/each}
		</ToggleGroup.Root>
	</div>
	<ul class="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-2 pt-0">
		{#each requests as one (one.id)}
			<li>
				<!-- eslint-disable svelte/no-navigation-without-resolve -- address() starts at the root -->
				<a
					href={address({ request: one.id })}
					aria-current={one === open ? 'page' : undefined}
					class="flex items-center gap-3 rounded-xl p-2 outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 md:aria-[current]:bg-muted"
				>
					<PersonAvatar person={one.person} class="size-10" />
					<span class="min-w-0 flex-1">
						<span class="block truncate text-sm font-medium">
							{one.person.name || m.person_no_name()}
						</span>
						<span class="block truncate text-xs text-muted-foreground">{one.team}</span>
					</span>
					<span class="text-xs text-muted-foreground tabular-nums">
						{m.album_count({ count: one.albums, text: showNumber(one.albums) })}
					</span>
				</a>
			</li>
		{:else}
			<li class="px-4 py-10 text-center text-sm text-muted-foreground">{m.requests_none()}</li>
		{/each}
	</ul>
	{#if data.list.pages > 1}
		<div class="border-t py-1">
			<Pagination
				page={data.page}
				pages={data.list.pages}
				address={(page: number) => address({ page })}
				small
			/>
		</div>
	{/if}
</nav>
<main class={['min-h-0 min-w-0 flex-1 overflow-y-auto', !pressed && 'max-md:hidden']}>
	{#if open}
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
			{#key open.id}<RequestDetails request={open} ondone={done} />{/key}
		</div>
	{/if}
</main>
<ShortMessage bind:this={message} />
