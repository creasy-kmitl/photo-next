<script lang="ts">
	import PencilIcon from '@lucide/svelte/icons/pencil';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { Me } from '#lib/me.js';
	import { m } from '#lib/paraglide/messages.js';
	import AccountRow from './account-row.svelte';
	import CreditField from './credit-field.svelte';
	import EditNameDialog from './edit-name-dialog.svelte';
	import EditUsernameDialog from './edit-username-dialog.svelte';
	import ProfilePicture from './profile-picture.svelte';

	/** `username`: '' when there is none yet. `showCredit`: null for people who do not upload. */
	type Props = { user: Me; username: string; showCredit: boolean | null };
	let { user, username, showCredit }: Props = $props();

	let editing = $state<'name' | 'username'>();
	const stop = () => (editing = undefined);
</script>

{#snippet row(what: 'name' | 'username', label: string, value: string)}
	<AccountRow {label}>
		<p class={['wrap-anywhere', !value && 'text-muted-foreground']}>
			{value || m.account_not_set()}
		</p>
		{#snippet action()}
			<Button variant="outline" size="sm" onclick={() => (editing = what)}>
				<PencilIcon data-icon="inline-start" />
				{m.edit()}
				<span class="sr-only">{label}</span>
			</Button>
		{/snippet}
	</AccountRow>
{/snippet}

<div class="pb-6"><ProfilePicture {user} /></div>
{@render row('name', m.profile_name(), user.name)}
{@render row('username', m.username(), username && `@${username}`)}
{#if showCredit !== null}<CreditField {user} shown={showCredit} />{/if}

<!-- Made anew each time, so that nothing typed earlier is left in them. -->
{#if editing === 'name'}
	<EditNameDialog current={user.name} onclose={stop} />
{:else if editing === 'username'}
	<EditUsernameDialog current={username} onclose={stop} />
{/if}
