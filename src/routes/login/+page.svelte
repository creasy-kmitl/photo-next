<script lang="ts">
	import CopyIcon from '@lucide/svelte/icons/copy';
	import ExternalLinkIcon from '@lucide/svelte/icons/external-link';
	import KeyRoundIcon from '@lucide/svelte/icons/key-round';
	import { resolve } from '$app/paths';
	import creasy from '#lib/assets/creasy.svg';
	import crew from '#lib/assets/crew.svg';
	import google from '#lib/assets/google.png';
	import { authClient } from '#lib/auth-client.js';
	import SiteFooter from '#lib/components/site-footer.svelte';
	import SiteHeader from '#lib/components/site-header.svelte';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Spinner } from '#lib/components/ui/spinner/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { pageTitle } from '#lib/site-name.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let passkeyFailed = $state(false);
	/** The way to log in that was pressed. All buttons wait until it leads somewhere. */
	let pressed = $state<'google' | 'creasy' | 'passkey'>();
	let giveUp: ReturnType<typeof setTimeout> | undefined;
	let copied = $state<boolean>();
	let accepted = $derived(data.accepted);
	let acceptBox = $state<HTMLElement | null>(null);
	let askedToAccept = $derived(data.error === 'not_accepted');
	const mustAccept = $derived(askedToAccept && !accepted);

	// Both logos are drawn for a white background, so these buttons stay white.
	const brand = 'bg-white text-neutral-900 hover:bg-neutral-100 hover:text-neutral-900';

	const link = 'inline-block rounded-sm font-medium underline underline-offset-4';

	const errors = {
		cancelled: m.login_error_cancelled,
		other_method: m.login_error_other_method,
		failed: m.login_error_failed
	};

	/** False when the box is not ticked yet. It then shows why, and moves to the box. */
	function checkAccepted() {
		if (accepted) return true;
		askedToAccept = true;
		acceptBox?.focus();
		return false;
	}

	function onsubmit(event: SubmitEvent & { currentTarget: HTMLFormElement }) {
		if (!checkAccepted()) return event.preventDefault();
		const { value } = event.submitter as HTMLButtonElement;
		// A moment later, because the browser leaves the value of a disabled button out of the form.
		setTimeout(() => (pressed = value === 'google' ? 'google' : 'creasy'));
		// No event tells that someone stopped the page from loading, so the buttons come back by themselves.
		clearTimeout(giveUp);
		giveUp = setTimeout(() => (pressed = undefined), 10_000);
	}

	/** Back from the login of Google or Creasy, the browser can show this page just as it was left. */
	function onpageshow({ persisted }: PageTransitionEvent) {
		if (persisted) pressed = undefined;
	}

	async function copy(address: string) {
		try {
			await navigator.clipboard.writeText(address);
			copied = true;
		} catch {
			// Some apps block copying. The address then appears in a field to copy by hand.
			copied = false;
		}
	}

	const selectAll = (event: FocusEvent & { currentTarget: HTMLInputElement }) =>
		event.currentTarget.select();

	async function usePasskey() {
		if (!checkAccepted()) return;
		clearTimeout(giveUp);
		pressed = 'passkey';
		passkeyFailed = false;
		const { error } = await authClient.signIn.passkey();
		if (error) {
			passkeyFailed = true;
			pressed = undefined;
		} else {
			// A full page load, so that every part of the page sees the new session.
			location.assign(data.returnTo);
		}
	}
</script>

<svelte:window {onpageshow} />

<svelte:head>
	<title>{pageTitle(m.login_title())}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<!-- As large as the logo in whose place it turns, so that the text stays where it is. -->
{#snippet spinner(size: string)}
	<Spinner class={size} data-icon="inline-start" role="presentation" aria-hidden="true" />
{/snippet}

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
					<Card.Description>
						{data.inApp
							? m.login_in_app({ app: data.inApp.app || m.login_this_app() })
							: m.login_description()}
					</Card.Description>
				</Card.Header>
				<Card.Content class="flex flex-col gap-4">
					{#if data.inApp}
						<!-- rel="external" keeps SvelteKit from opening the link inside this page. -->
						<Button href={data.inApp.openLink} rel="external" size="lg">
							<ExternalLinkIcon data-icon="inline-start" />
							{m.login_open_browser()}
						</Button>
						<Button
							variant="outline"
							size="lg"
							class="bg-background"
							onclick={() => copy(data.inApp!.address)}
						>
							<CopyIcon data-icon="inline-start" />
							<span aria-live="polite">{copied ? m.login_link_copied() : m.login_copy_link()}</span>
						</Button>
						{#if copied === false}
							<Input
								readonly
								value={data.inApp.address}
								aria-label={m.login_copy_link()}
								onfocus={selectAll}
							/>
						{/if}
						<p class="leading-relaxed text-muted-foreground">{m.login_in_app_help()}</p>
					{:else}
						<div role="alert" class="text-sm text-destructive empty:hidden">
							{passkeyFailed
								? m.login_error_passkey()
								: data.error && data.error !== 'not_accepted'
									? errors[data.error]()
									: ''}
						</div>
						<Field.Field orientation="horizontal" data-invalid={mustAccept}>
							<Checkbox
								bind:ref={acceptBox}
								bind:checked={accepted}
								id="accepted"
								name="accepted"
								form="login"
								required
								aria-invalid={mustAccept}
								aria-describedby={mustAccept ? 'accepted-error' : undefined}
							/>
							<Field.Content>
								<Field.Label for="accepted" class="block leading-relaxed font-normal">
									{m.login_accept()}<a href={resolve('/privacy')} target="_blank" class={link}>
										{m.privacy_title()}
									</a>{m.login_accept_and()}<a
										href={resolve('/terms')}
										target="_blank"
										class={link}
									>
										{m.terms_title()}
									</a>
								</Field.Label>
								{#if mustAccept}
									<Field.Error id="accepted-error">{m.login_error_not_accepted()}</Field.Error>
								{/if}
							</Field.Content>
						</Field.Field>
						{#if data.providers.google || data.providers.creasy}
							<form id="login" method="POST" novalidate {onsubmit} class="flex flex-col gap-3">
								<input type="hidden" name="returnTo" value={data.returnTo} />
								{#if data.providers.google}
									<Button
										type="submit"
										name="provider"
										value="google"
										variant="outline"
										size="lg"
										class={[brand, pressed === 'google' && 'disabled:opacity-100']}
										disabled={Boolean(pressed)}
										aria-busy={pressed === 'google'}
									>
										{#if pressed === 'google'}
											{@render spinner('size-5')}
										{:else}
											<img src={google} alt="" class="size-5" data-icon="inline-start" />
										{/if}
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
										class={[brand, pressed === 'creasy' && 'disabled:opacity-100']}
										disabled={Boolean(pressed)}
										aria-busy={pressed === 'creasy'}
									>
										{#if pressed === 'creasy'}
											{@render spinner('h-4 w-6')}
										{:else}
											<img src={creasy} alt="" class="h-4 w-6" data-icon="inline-start" />
										{/if}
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
							class={['bg-background', pressed === 'passkey' && 'disabled:opacity-100']}
							onclick={usePasskey}
							disabled={Boolean(pressed)}
							aria-busy={pressed === 'passkey'}
						>
							<ButtonIcon icon={KeyRoundIcon} busy={pressed === 'passkey'} />
							{m.login_passkey()}
						</Button>
					{/if}
				</Card.Content>
			</div>
		</Card.Root>
	</main>
	<SiteFooter user={data.user} compact />
</div>
