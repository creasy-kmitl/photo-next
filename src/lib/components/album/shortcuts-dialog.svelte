<script lang="ts">
	import pressing from '#lib/assets/pressing.svg';
	import pressingStill from '#lib/assets/pressing-still.svg';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Kbd from '#lib/components/ui/kbd/index.js';
	import { m } from '#lib/paraglide/messages.js';

	/** `studio`: photos are not opened there, but they can be deleted. */
	let { open = $bindable(), studio = false }: { open: boolean; studio?: boolean } = $props();

	// Only opened by a key, so never on the server.
	const command = /Mac|iP/.test(navigator.platform) ? '⌘' : 'Ctrl';
	const shortcuts = $derived([
		{ text: m.shortcut_all(), ways: [[command, 'A']] },
		{ text: m.shortcut_one(), ways: [[command, m.shortcut_click()], ['Space']] },
		{
			text: m.shortcut_range(),
			ways: [
				['Shift', m.shortcut_click()],
				['Shift', '← ↑ ↓ →']
			]
		},
		{ text: m.shortcut_move(), ways: [['← ↑ ↓ →']] },
		studio
			? { text: m.shortcut_delete(), ways: [['Delete']] }
			: { text: m.shortcut_open(), ways: [['Enter']] },
		{ text: m.shortcut_menu(), ways: [[m.shortcut_right_click()]] },
		{ text: m.shortcut_stop(), ways: [['Esc']] },
		{ text: m.shortcut_list(), ways: [['?']] }
	]);
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-dvh overflow-x-hidden overflow-y-auto sm:max-w-md">
		<DialogPicture picture={{ moving: pressing, still: pressingStill }} low />
		<Dialog.Header>
			<Dialog.Title>{m.shortcuts()}</Dialog.Title>
		</Dialog.Header>
		<dl class="grid gap-3">
			{#each shortcuts as { text, ways } (text)}
				<div class="flex min-h-6 items-center justify-between gap-4">
					<dt>{text}</dt>
					<dd class="flex flex-wrap justify-end gap-x-4 gap-y-1">
						{#each ways as keys, way (way)}
							<Kbd.Group>
								{#each keys as key (key)}<Kbd.Root>{key}</Kbd.Root>{/each}
							</Kbd.Group>
						{/each}
					</dd>
				</div>
			{/each}
		</dl>
	</Dialog.Content>
</Dialog.Root>
