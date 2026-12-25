<script lang="ts">
	import { page } from '$app/state';
	import { createApi } from '#lib/api.js';
	import AccountLink from '#lib/components/account-link.svelte';
	import LanguageSwitcher from '#lib/components/language-switcher.svelte';
	import Logo from '#lib/components/logo.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let health = $derived(data.health);
	let checking = $state(false);

	async function checkAgain() {
		checking = true;
		const result = await createApi(page.url.origin).internal.health.get();
		health = result.data;
		checking = false;
	}
</script>

<svelte:head>
	<title>CreasyPhoto NEXT</title>
</svelte:head>

<main class="mx-auto flex max-w-4xl flex-col gap-10 px-5 py-10 sm:py-16">
	<header class="flex flex-col gap-6">
		<div class="flex items-center justify-between gap-4">
			<Logo />
			<div class="flex items-center gap-3">
				<LanguageSwitcher />
				<AccountLink user={data.user} />
			</div>
		</div>
		<h1 class="text-3xl leading-snug font-semibold text-balance sm:text-4xl sm:leading-snug">
			{m.page_title()}
		</h1>
		<p class="max-w-prose font-reading leading-relaxed text-muted-foreground">{m.page_intro()}</p>
	</header>

	<div class="grid gap-5 md:grid-cols-2">
		<Card.Root>
			<Card.Header>
				<Card.Title>IBM Plex Sans Thai</Card.Title>
				<Card.Description>{m.font_interface()}</Card.Description>
			</Card.Header>
			<Card.Content>
				<p class="text-lg leading-relaxed" data-testid="font-interface">{m.font_sample()}</p>
			</Card.Content>
		</Card.Root>
		<Card.Root>
			<Card.Header>
				<Card.Title>IBM Plex Sans Thai Looped</Card.Title>
				<Card.Description>{m.font_reading()}</Card.Description>
			</Card.Header>
			<Card.Content>
				<p class="font-reading text-lg leading-relaxed" data-testid="font-reading">
					{m.font_sample()}
				</p>
			</Card.Content>
		</Card.Root>
	</div>

	<Card.Root>
		<Card.Header>
			<Card.Title>{m.system_title()}</Card.Title>
			<Card.Description>{m.system_description()}</Card.Description>
		</Card.Header>
		<Card.Content aria-live="polite">
			{#if health}
				<dl class="flex flex-col gap-3">
					<div class="flex items-center justify-between gap-4">
						<dt>{m.system_database()}</dt>
						<dd data-testid="database">{health.database}</dd>
					</div>
					<Separator />
					<div class="flex items-center justify-between gap-4">
						<dt>{m.system_storage()}</dt>
						<dd><Badge>{m.system_ready()}</Badge></dd>
					</div>
				</dl>
			{:else}
				<p class="text-destructive">{m.system_failed()}</p>
			{/if}
		</Card.Content>
		<Card.Footer>
			<Button onclick={checkAgain} disabled={checking}>{m.system_check_again()}</Button>
		</Card.Footer>
	</Card.Root>
</main>
