<script lang="ts">
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import { resolve } from '$app/paths';
	import { navigating, page } from '$app/state';
	import DeleteSection from '#lib/components/account/delete-section.svelte';
	import ProfileSection from '#lib/components/account/profile-section.svelte';
	import { accountSections } from '#lib/components/account/sections.js';
	import SignInSection from '#lib/components/account/sign-in-section.svelte';
	import StorageSection from '#lib/components/account/storage-section.svelte';
	import Suspended from '#lib/components/account/suspended.svelte';
	import RowSkeletons from '#lib/components/row-skeletons.svelte';
	import SiteFooter from '#lib/components/site-footer.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { pageTitle } from '#lib/site-name.js';
	import { atOnce, longWait } from '#lib/slow-navigation.svelte.js';
	import type { PageProps } from './$types';

	let { data, params }: PageProps = $props();

	/** Another section that is on its way. Its name and the menu change at once. */
	const next = $derived(
		navigating.to?.route.id === page.route.id ? navigating.to?.params : undefined
	);
	const waiting = longWait(() => next !== undefined && next !== null, atOnce);
	const chosen = $derived((waiting.current && next ? next : params).section);

	// The address without a section is the menu on phones. Wider screens have room for the first
	// section beside it.
	const onlyMenu = $derived(chosen === undefined);
	const sections = $derived(
		accountSections.filter(({ id }) => id !== 'storage' || data.account.hasStorage)
	);
	const current = $derived(sections.find(({ id }) => id === chosen) ?? sections[0]);
</script>

<svelte:head>
	<title
		>{pageTitle(
			data.suspension ? m.account_suspended() : onlyMenu ? m.account_title() : current.name()
		)}</title
	>
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 sm:px-6">
	<SiteHeader user={data.user} />
	<main class="flex-1 pt-4 pb-12 md:pt-8">
		{#if data.suspension}
			<Suspended suspension={data.suspension} />
		{:else}
			<h1 class={['text-2xl font-semibold', !onlyMenu && 'max-md:sr-only']}>{m.account_title()}</h1>
			<div class="mt-4 grid grid-cols-1 gap-x-12 md:mt-6 md:grid-cols-[14rem_minmax(0,1fr)]">
				<nav aria-label={m.account_title()} class={onlyMenu ? undefined : 'max-md:hidden'}>
					<ul class="flex flex-col max-md:divide-y max-md:rounded-2xl max-md:border md:gap-1">
						{#each sections as section (section.id)}
							<li>
								<a
									href={resolve('/account/[[section]]', { section: section.id })}
									aria-current={current === section ? 'page' : undefined}
									class="flex h-14 items-center gap-3 rounded-2xl px-4 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:h-10 md:rounded-xl md:px-3 md:text-muted-foreground md:hover:bg-muted md:aria-[current]:bg-muted md:aria-[current]:font-medium md:aria-[current]:text-foreground"
								>
									<section.icon class="size-4 shrink-0" />
									{section.name()}
									<ChevronRightIcon class="ml-auto size-4 text-muted-foreground md:hidden" />
								</a>
							</li>
						{/each}
					</ul>
				</nav>
				<section aria-labelledby="section" class={['max-w-xl', onlyMenu && 'max-md:hidden']}>
					<a
						href={resolve('/account/[[section]]', {})}
						class="mb-3 inline-flex items-center gap-1 rounded-sm py-1 text-sm text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:hidden"
					>
						<ChevronLeftIcon class="size-4" />
						{m.account_title()}
					</a>
					<h2 id="section" class="mb-6 text-xl font-semibold">{current.name()}</h2>
					{#if waiting.current}
						<RowSkeletons count={3} />
					{:else if data.user}
						{#if current.id === 'profile'}
							<ProfileSection
								user={data.user}
								username={data.account.username}
								showCredit={data.showCredit}
							/>
						{:else if current.id === 'storage'}
							{#if data.storage}
								<StorageSection {...data.storage} studio={data.user.role !== 'user'} />
							{/if}
						{:else if current.id === 'delete'}
							{#if data.deletion}<DeleteSection user={data.user} {...data.deletion} />{/if}
						{:else if data.signIn}
							<SignInSection user={data.user} signIn={data.signIn} />
						{/if}
					{/if}
				</section>
			</div>
		{/if}
	</main>
	<SiteFooter user={data.user} compact />
</div>
