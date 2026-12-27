<script lang="ts">
	import KeyRoundIcon from '@lucide/svelte/icons/key-round';
	import LinkIcon from '@lucide/svelte/icons/link';
	import LogOutIcon from '@lucide/svelte/icons/log-out';
	import MonitorIcon from '@lucide/svelte/icons/monitor';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import SmartphoneIcon from '@lucide/svelte/icons/smartphone';
	import TrashIcon from '@lucide/svelte/icons/trash';
	import UnlinkIcon from '@lucide/svelte/icons/unlink';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import creasy from '#lib/assets/creasy.svg';
	import google from '#lib/assets/google.png';
	import { authClient } from '#lib/auth-client.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { Me } from '#lib/me.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { LinkProblem, SignIn } from '#lib/server/sign-in.js';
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

	/** Which of the lists the last failure belongs to. */
	let failed = $state<'accounts' | 'passkeys' | 'devices'>();
	let waiting = $state(false);
	let problem = $derived(signIn.problem);

	const date = new Intl.DateTimeFormat(getLocale(), {
		dateStyle: 'medium',
		timeZone: 'Asia/Bangkok'
	});

	// The device shows this name when it asks which passkey to use.
	const passkeyName = $derived(user.email ?? (user.name || m.account_title()));

	async function change(what: () => Promise<{ error: unknown }>) {
		waiting = true;
		const { error } = await what().catch((error: unknown) => ({ error }));
		failed = error ? 'passkeys' : undefined;
		await invalidateAll();
		waiting = false;
	}

	const submit =
		(list: 'accounts' | 'devices'): SubmitFunction =>
		() => {
			waiting = true;
			problem = null;
			return async ({ result, update }) => {
				failed = result.type === 'failure' || result.type === 'error' ? list : undefined;
				// An error would replace the whole page. The text beside the button is enough.
				if (result.type !== 'error') await update();
				waiting = false;
			};
		};
</script>

{#snippet alert(text: string | false | null | undefined)}
	<div role="alert" class="pb-3 text-sm text-destructive empty:hidden">{text || ''}</div>
{/snippet}

<div class="flex flex-col gap-10">
	<section aria-labelledby="linked">
		<h3 id="linked" class="pb-3 text-sm wrap-anywhere text-muted-foreground">
			{m.accounts_linked()} · {user.email ?? m.account_email_unverified()}
		</h3>
		{@render alert(
			failed === 'accounts' ? m.account_passkey_failed() : problem && problems[problem]()
		)}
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
						<!-- Linking leaves the site, so the browser sends that form itself. -->
						<form
							method="POST"
							action={linked ? '?/unlink' : '?/link'}
							{@attach linked && enhance(submit('accounts'))}
						>
							<input type="hidden" name="provider" value={provider} />
							<Button
								type="submit"
								variant="outline"
								size="sm"
								class="min-w-28"
								disabled={waiting || (linked && onlyOne)}
							>
								{#if linked}
									<UnlinkIcon data-icon="inline-start" />
									{m.account_unlink()}
								{:else}
									<LinkIcon data-icon="inline-start" />
									{m.account_link()}
								{/if}
								<span class="sr-only">{company.name}</span>
							</Button>
						</form>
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
			<Button
				variant="outline"
				size="sm"
				disabled={waiting}
				onclick={() => change(() => authClient.passkey.addPasskey({ name: passkeyName }))}
			>
				<PlusIcon data-icon="inline-start" />
				{m.account_passkey_add()}
			</Button>
		</div>
		{@render alert(failed === 'passkeys' && m.account_passkey_failed())}
		<ul>
			{#each passkeys as passkey (passkey.id)}
				<ItemRow
					title={m.account_passkeys()}
					text={m.account_passkey_added({ date: date.format(passkey.createdAt) })}
				>
					{#snippet media()}<KeyRoundIcon class="size-5" />{/snippet}
					{#snippet action()}
						<Button
							variant="outline"
							size="sm"
							disabled={waiting}
							onclick={() => change(() => authClient.passkey.deletePasskey({ id: passkey.id }))}
						>
							<TrashIcon data-icon="inline-start" />
							{m.account_passkey_delete()}
						</Button>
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
				<form method="POST" action="?/logOutDevice" {@attach enhance(submit('devices'))}>
					<Button type="submit" variant="outline" size="sm" disabled={waiting}>
						<LogOutIcon data-icon="inline-start" />
						{m.devices_log_out_others()}
					</Button>
				</form>
			{/if}
		</div>
		{@render alert(failed === 'devices' && m.save_failed())}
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
							<form method="POST" action="?/logOutDevice" {@attach enhance(submit('devices'))}>
								<input type="hidden" name="device" value={device.id} />
								<Button type="submit" variant="outline" size="sm" disabled={waiting}>
									<LogOutIcon data-icon="inline-start" />
									{m.devices_log_out()}
									<span class="sr-only">{name}</span>
								</Button>
							</form>
						{/if}
					{/snippet}
				</ItemRow>
			{/each}
		</ul>
	</section>
</div>
