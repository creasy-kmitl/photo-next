<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as ContextMenu from '#lib/components/ui/context-menu/index.js';
	import type { PhotoPicker } from '#lib/photo-picker.js';

	type Props = {
		picker: PhotoPicker;
		open: boolean;
		/** The photos that it is about. */
		places: number[];
		/** Leaves the right click to the browser. */
		disabled?: boolean;
		/** The element that holds the photos. Spread these on it. */
		children: Snippet<[Record<string, unknown>]>;
		items: Snippet;
	};
	let {
		picker,
		open = $bindable(),
		places = $bindable(),
		disabled = false,
		children,
		items
	}: Props = $props();

	/** Goes back to the photo, unless the menu has opened something on top. */
	function focusPhoto(event: Event) {
		event.preventDefault();
		if (!document.querySelector('[role=dialog], [role=alertdialog]')) picker.focusLast();
	}
</script>

<!-- What people get with a right click on a photo. Phones and tablets have the buttons. -->
<ContextMenu.Root bind:open>
	<ContextMenu.Trigger {disabled}>
		{#snippet child({ props }: { props: Record<string, unknown> })}
			{@render children({
				...props,
				disabled: undefined,
				tabindex: undefined,
				// It would open with a long press, which is how photos are dragged there.
				onpointerdown: undefined,
				oncontextmenu: (event: MouseEvent) => {
					const aimed = disabled ? undefined : picker.aim(event);
					if (!aimed) return;
					places = aimed;
					(props.oncontextmenu as (event: MouseEvent) => void)(event);
				}
			})}
		{/snippet}
	</ContextMenu.Trigger>
	<!-- Solid, because it lies on photos. The blur would let their colors through at the edges. -->
	<ContextMenu.Content class="min-w-52 bg-popover before:hidden" onCloseAutoFocus={focusPhoto}>
		{@render items()}
	</ContextMenu.Content>
</ContextMenu.Root>
