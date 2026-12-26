<script lang="ts">
	import KeyRoundIcon from '@lucide/svelte/icons/key-round';
	import creasy from '#lib/assets/creasy.svg';
	import crew from '#lib/assets/crew.svg';
	import google from '#lib/assets/google.png';
	import { authClient } from '#lib/auth-client.js';
	import SiteFooter from '#lib/components/site-footer.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let passkeyFailed = $state(false);
	let waiting = $state(false);

	// Both logos are drawn for a white background, so these buttons stay white.
	const brand = 'bg-white text-neutral-900 hover:bg-neutral-100 hover:text-neutral-900';

	const errors = {
		cancelled: m.login_error_cancelled,
		other_method: m.login_error_other_method,
		failed: m.login_error_failed
	};

	async function usePasskey() {
		waiting = true;
		passkeyFailed = false;
		const { error } = await authClient.signIn.passkey();
		if (error) {
			passkeyFailed = true;
			waiting = false;
		} else {
			// A full page load, so that every part of the page sees the new session.
			location.assign(data.returnTo);
		}
	}
</script>

<svelte:head>
	<title>{m.login_title()} · CreasyPhoto NEXT</title>
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 sm:px-6">
	<SiteHeader user={data.user} />
	<main class="flex flex-1 flex-col items-center justify-center pt-2 pb-10 sm:py-12">
		<Card.Root class="w-full max-w-md gap-0 py-0 lg:max-w-4xl lg:flex-row">
			<!-- The people stand in the lower part, so a short frame crops only the sky. -->
			<img
				src={crew}
				alt=""
				width="800"
				height="900"
				class="aspect-video w-full object-cover object-bottom lg:aspect-8/9 lg:w-1/2 lg:rounded-none!"
			/>
			<div
				class="flex flex-1 flex-col justify-center gap-(--card-spacing) py-(--card-spacing) lg:px-4"
			>
				<Card.Header>
					<h1><Card.Title class="text-xl">{m.login_title()}</Card.Title></h1>
					<Card.Description>{m.login_description()}</Card.Description>
				</Card.Header>
				<Card.Content class="flex flex-col gap-4">
					<div role="alert" class="text-sm text-destructive empty:hidden">
						{passkeyFailed ? m.login_error_passkey() : data.error ? errors[data.error]() : ''}
					</div>
					{#if data.providers.google || data.providers.creasy}
						<form method="POST" class="flex flex-col gap-3">
							<input type="hidden" name="returnTo" value={data.returnTo} />
							{#if data.providers.google}
								<Button
									type="submit"
									name="provider"
									value="google"
									variant="outline"
									size="lg"
									class={brand}
								>
									<img src={google} alt="" class="size-5" data-icon="inline-start" />
									{m.login_google()}
								</Button>
							{/if}
							{#if data.providers.creasy}
								<Button
									type="submit"
									name="provider"
									value="creasy"
									variant="outline"
									size="lg"
									class={brand}
								>
									<img src={creasy} alt="" class="h-4 w-6" data-icon="inline-start" />
									{m.login_creasy()}
								</Button>
							{/if}
						</form>
						<div class="flex items-center gap-3 text-muted-foreground">
							<Separator class="flex-1" />
							{m.login_or()}
							<Separator class="flex-1" />
						</div>
					{/if}
					<Button
						variant="outline"
						size="lg"
						class="bg-background"
						onclick={usePasskey}
						disabled={waiting}
					>
						<KeyRoundIcon data-icon="inline-start" />
						{m.login_passkey()}
					</Button>
				</Card.Content>
				<Card.Footer>
					<p class="font-reading text-sm leading-relaxed text-muted-foreground">
						{m.login_passkey_hint()}
					</p>
				</Card.Footer>
			</div>
		</Card.Root>
	</main>
	<SiteFooter user={data.user} compact />
</div>
