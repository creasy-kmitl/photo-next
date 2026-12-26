<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import InfoIcon from '@lucide/svelte/icons/info';
	import XIcon from '@lucide/svelte/icons/x';
	import type { AlbumPhoto } from '#lib/album-photos.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import PhotoDetails from './photo-details.svelte';

	/** The button for the details of the photo in full screen, and the sheet that it opens. */
	let { photo }: { photo: AlbumPhoto | undefined } = $props();

	/** From the bottom on phones, where the thumb is, and from the side where there is room. */
	const wide = new MediaQuery('min-width: 40rem');

	let content = $state<HTMLElement | null>(null);
	/** Not the close button, which Safari would then show with a ring. */
	function focusSheet(event: Event) {
		event.preventDefault();
		content?.focus({ preventScroll: true });
	}
</script>

<Sheet.Root>
	<Sheet.Trigger disabled={!photo}>
		{#snippet child({ props })}
			<Button {...props} variant="ghost" class="max-sm:w-9 max-sm:px-0">
				<InfoIcon />
				<span class="max-sm:sr-only">{m.photo_details()}</span>
			</Button>
		{/snippet}
	</Sheet.Trigger>
	<Sheet.Content
		bind:ref={content}
		side={wide.current ? 'right' : 'bottom'}
		showCloseButton={false}
		onOpenAutoFocus={focusSheet}
		class="dark outline-none data-[side=bottom]:max-h-[75dvh] data-[side=bottom]:rounded-t-2xl"
	>
		<Sheet.Header>
			<Sheet.Title>{m.photo_details()}</Sheet.Title>
			<Sheet.Close>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="ghost"
						size="icon"
						class="absolute top-4 right-4"
						aria-label={m.photo_close()}
					>
						<XIcon class="size-5" />
					</Button>
				{/snippet}
			</Sheet.Close>
		</Sheet.Header>
		<div
			class="min-h-0 overflow-y-auto overscroll-contain px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
		>
			{#if photo}
				<PhotoDetails {photo} />
			{/if}
		</div>
	</Sheet.Content>
</Sheet.Root>
