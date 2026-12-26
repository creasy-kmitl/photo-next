<script lang="ts">
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Kbd from '#lib/components/ui/kbd/index.js';
	import { m } from '#lib/paraglide/messages.js';

	let { open = $bindable() }: { open: boolean } = $props();

	// Only opened by a key, so never on the server.
	const command = /Mac|iP/.test(navigator.platform) ? '⌘' : 'Ctrl';
	const shortcuts = [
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
		{ text: m.shortcut_open(), ways: [['Enter']] },
		{ text: m.shortcut_stop(), ways: [['Esc']] },
		{ text: m.shortcut_list(), ways: [['?']] }
	];
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-md">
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
