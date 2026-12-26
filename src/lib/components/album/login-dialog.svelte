<script lang="ts">
	import LogInIcon from '@lucide/svelte/icons/log-in';
	import XIcon from '@lucide/svelte/icons/x';
	import liking from '#lib/assets/liking.svg';
	import likingStill from '#lib/assets/liking-still.svg';
	import MovingPicture from '#lib/components/moving-picture.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { loginPath } from '#lib/login-path.js';
	import { m } from '#lib/paraglide/messages.js';

	/** `returnTo`: the address to come back to after logging in. */
	let { open = $bindable(), returnTo }: { open: boolean; returnTo: string } = $props();
</script>

<Dialog.Root bind:open>
	<Dialog.Content showCloseButton={false} class="overflow-hidden sm:max-w-sm">
		<!-- As wide as the dialog, up to its edges. -->
		<div class="-mx-6 -mt-6">
			<MovingPicture
				picture={{ moving: liking, still: likingStill }}
				class="aspect-480/230 w-full"
			/>
		</div>
		<Dialog.Header>
			<Dialog.Title>{m.favorites_login()}</Dialog.Title>
			<Dialog.Description>{m.favorites_login_why()}</Dialog.Description>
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
