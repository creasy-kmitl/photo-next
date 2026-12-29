<script lang="ts">
	import LogInIcon from '@lucide/svelte/icons/log-in';
	import XIcon from '@lucide/svelte/icons/x';
	import liking from '#lib/assets/liking.svg';
	import likingStill from '#lib/assets/liking-still.svg';
	import seeking from '#lib/assets/seeking.svg';
	import seekingStill from '#lib/assets/seeking-still.svg';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { loginPath } from '#lib/login-path.js';
	import { m } from '#lib/paraglide/messages.js';

	type Props = {
		open: boolean;
		/** The address to come back to after logging in. */
		returnTo: string;
		/** What needs the login. */
		reason?: 'favorites' | 'faces';
	};
	let { open = $bindable(), returnTo, reason = 'favorites' }: Props = $props();

	const looks = {
		favorites: {
			title: m.favorites_login(),
			why: m.favorites_login_why(),
			picture: { moving: liking, still: likingStill }
		},
		faces: {
			title: m.faces_login(),
			why: m.faces_login_why(),
			picture: { moving: seeking, still: seekingStill }
		}
	};
	const look = $derived(looks[reason]);
</script>

<Dialog.Root bind:open>
	<Dialog.Content showCloseButton={false} class="overflow-hidden sm:max-w-sm">
		<DialogPicture picture={look.picture} low={reason === 'faces'} />
		<Dialog.Header>
			<Dialog.Title>{look.title}</Dialog.Title>
			<Dialog.Description>{look.why}</Dialog.Description>
		</Dialog.Header>
		<div class="grid auto-cols-fr grid-flow-col gap-3">
			<Dialog.Close>
				{#snippet child({ props })}
					<Button {...props} variant="outline">
						<XIcon data-icon="inline-start" />
						{m.photo_close()}
					</Button>
				{/snippet}
			</Dialog.Close>
			<Button href={loginPath(returnTo)}>
				<LogInIcon data-icon="inline-start" />
				{m.login_title()}
			</Button>
		</div>
	</Dialog.Content>
</Dialog.Root>
