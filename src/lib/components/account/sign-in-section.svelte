<script lang="ts">
	import KeyRoundIcon from '@lucide/svelte/icons/key-round';
	import LinkIcon from '@lucide/svelte/icons/link';
	import LogOutIcon from '@lucide/svelte/icons/log-out';
	import MonitorIcon from '@lucide/svelte/icons/monitor';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import SmartphoneIcon from '@lucide/svelte/icons/smartphone';
	import TrashIcon from '@lucide/svelte/icons/trash';
	import UnlinkIcon from '@lucide/svelte/icons/unlink';
	import { invalidateAll } from '$app/navigation';
	import creasy from '#lib/assets/creasy.svg';
	import google from '#lib/assets/google.png';
	import loggingOut from '#lib/assets/logging-out.svg';
	import loggingOutStill from '#lib/assets/logging-out-still.svg';
	import unkeying from '#lib/assets/unkeying.svg';
	import unkeyingStill from '#lib/assets/unkeying-still.svg';
	import unlinking from '#lib/assets/unlinking.svg';
	import unlinkingStill from '#lib/assets/unlinking-still.svg';
	import { authClient } from '#lib/auth-client.js';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { Me } from '#lib/me.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { LinkProblem, SignIn } from '#lib/server/sign-in.js';
	import AskFirst from './ask-first.svelte';
	import ItemRow from './item-row.svelte';

	let { user, signIn }: { user: Me; signIn: SignIn } = $props();
	const { accounts, onlyOne, passkeys, devices } = $derived(signIn);

	const companies = {
		google: { name: 'Google', logo: google },
		creasy: { name: 'Creasy', logo: creasy }
	};
	const problems: Record<LinkProblem, () => string> = {
		cancelled: m.account_link_cancelled,
		taken: m.account_link_taken,
		unverified: m.account_link_unverified,
		failed: m.account_link_failed
	};

	const pictures = {
		unlink: { moving: unlinking, still: unlinkingStill },
		passkey: { moving: unkeying, still: unkeyingStill },
		device: { moving: loggingOut, still: loggingOutStill }
	};

	let adding = $state(false);
	let notAdded = $state(false);

	const date = new Intl.DateTimeFormat(getLocale(), {
		dateStyle: 'medium',
		timeZone: 'Asia/Bangkok'
	});

	// The device shows this name when it asks which passkey to use.
	const passkeyName = $derived(user.email ?? (user.name || m.account_title()));

	async function addPasskey() {
		adding = true;
		const { error } = await authClient.passkey
			.addPasskey({ name: passkeyName })
			.catch((error: unknown) => ({ error }));
		notAdded = !!error;
		await invalidateAll();
		adding = false;
	}
	async function deletePasskey(id: string) {
		const { error } = await authClient.passkey.deletePasskey({ id });
		if (!error) await invalidateAll();
		return !error;
	}
</script>

{#snippet alert(text: string | false | null | undefined)}
	<div role="alert" class="pb-3 text-sm text-destructive empty:hidden">{text || ''}</div>
{/snippet}

<div class="flex flex-col gap-10">
	<section aria-labelledby="linked">
		<h3 id="linked" class="pb-3 text-sm wrap-anywhere text-muted-foreground">
			{m.accounts_linked()} · {user.email ?? m.account_email_unverified()}
		</h3>
		{@render alert(signIn.problem && problems[signIn.problem]())}
		<ul>
			{#each accounts as { provider, linked } (provider)}
				{const company = $derived(companies[provider])}
				<ItemRow
					title={company.name}
					text={linked
						? onlyOne
							? m.account_linked_only()
							: m.account_linked()
						: m.account_not_linked()}
				>
					{#snippet media()}
						<img src={company.logo} alt="" class="size-6 object-contain" />
					{/snippet}
					{#snippet action()}
						{#if linked}
							<AskFirst
								button={m.account_unlink()}
								about={company.name}
								icon={UnlinkIcon}
								class="min-w-28"
								disabled={onlyOne}
								picture={pictures.unlink}
								title={m.account_unlink_title({ name: company.name })}
								text={m.account_unlink_what({ name: company.name })}
								problem={m.account_passkey_failed()}
								action="?/unlink"
								fields={{ provider }}
							/>
						{:else}
							<!-- Linking leaves the site, so the browser sends this form itself. -->
							<form method="POST" action="?/link">
								<input type="hidden" name="provider" value={provider} />
								<Button type="submit" variant="outline" size="sm" class="min-w-28">
									<LinkIcon data-icon="inline-start" />
									{m.account_link()}
									<span class="sr-only">{company.name}</span>
								</Button>
							</form>
						{/if}
					{/snippet}
				</ItemRow>
			{/each}
		</ul>
	</section>

	<section aria-labelledby="passkeys">
		<div class="flex items-center justify-between gap-4 pb-3">
			<div class="min-w-0 text-sm text-muted-foreground">
				<h3 id="passkeys">{m.account_passkeys()}</h3>
				<p>{m.account_passkeys_description()}</p>
			</div>
			<Button variant="outline" size="sm" disabled={adding} onclick={addPasskey}>
				<ButtonIcon icon={PlusIcon} busy={adding} />
				{m.account_passkey_add()}
			</Button>
		</div>
		{@render alert(notAdded && m.account_passkey_failed())}
		<ul>
			{#each passkeys as passkey (passkey.id)}
				<ItemRow
					title={m.account_passkeys()}
					text={m.account_passkey_added({ date: date.format(passkey.createdAt) })}
				>
					{#snippet media()}<KeyRoundIcon class="size-5" />{/snippet}
					{#snippet action()}
						<AskFirst
							button={m.account_passkey_delete()}
							about={m.account_passkey_added({ date: date.format(passkey.createdAt) })}
							icon={TrashIcon}
							picture={pictures.passkey}
							title={m.account_passkey_delete_title()}
							text={m.account_passkey_delete_what()}
							problem={m.account_passkey_failed()}
							run={() => deletePasskey(passkey.id)}
						/>
					{/snippet}
				</ItemRow>
			{:else}
				<li class="border-y py-4 text-muted-foreground">{m.account_passkeys_none()}</li>
			{/each}
		</ul>
	</section>

	<section aria-labelledby="devices">
		<!-- As high as with the button, so that nothing moves when it goes. -->
		<div class="flex min-h-8 items-center justify-between gap-4 pb-3">
			<h3 id="devices" class="text-sm text-muted-foreground">{m.devices_title()}</h3>
			{#if devices.length > 2}
				<AskFirst
					button={m.devices_log_out_others()}
					icon={LogOutIcon}
					picture={pictures.device}
					title={m.devices_log_out_others_title()}
					text={m.devices_log_out_others_what()}
					problem={m.devices_log_out_failed()}
					action="?/logOutDevice"
				/>
			{/if}
		</div>
		<ul>
			{#each devices as device (device.id)}
				{const name = $derived(
					device.browser && device.system
						? m.devices_name({ browser: device.browser, system: device.system })
						: (device.browser ?? device.system ?? m.devices_unknown())
				)}
				<ItemRow
					title={name}
					text={device.current
						? m.devices_this()
						: m.devices_used({ date: date.format(device.usedAt) })}
				>
					{#snippet media()}
						{#if device.phone}<SmartphoneIcon class="size-5" />
						{:else}<MonitorIcon class="size-5" />{/if}
					{/snippet}
					{#snippet action()}
						{#if !device.current}
							<AskFirst
								button={m.devices_log_out()}
								about={name}
								icon={LogOutIcon}
								picture={pictures.device}
								title={m.devices_log_out_title({ name })}
								text={m.devices_log_out_what()}
								problem={m.devices_log_out_failed()}
								action="?/logOutDevice"
								fields={{ device: device.id }}
							/>
						{/if}
					{/snippet}
				</ItemRow>
			{/each}
		</ul>
	</section>
</div>
