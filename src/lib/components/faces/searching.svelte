<script lang="ts">
	import XIcon from '@lucide/svelte/icons/x';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { m } from '#lib/paraglide/messages.js';

	/** In full screen while a search by face is on its way. `pictures`: some of the photos searched. */
	type Props = { title: string; face: string; pictures: string[]; onclose: () => void };
	let { title, face, pictures, onclose }: Props = $props();

	const around = $derived(pictures.slice(0, 6));
	let content = $state<HTMLElement | null>(null);
</script>

<Dialog.Root open onOpenChange={(open: boolean) => !open && onclose()}>
	<Dialog.Content
		showCloseButton={false}
		bind:ref={content}
		onOpenAutoFocus={(event: Event) => {
			event.preventDefault();
			content?.focus({ preventScroll: true });
		}}
		class="dark inset-0 flex max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none bg-black p-0 text-foreground ring-0 sm:max-w-none data-open:zoom-in-100"
	>
		<div class="flex h-15 shrink-0 items-center px-3">
			<Dialog.Close>
				{#snippet child({ props })}
					<Button {...props} variant="ghost" size="icon" aria-label={m.photo_close()}>
						<XIcon class="size-5" />
					</Button>
				{/snippet}
			</Dialog.Close>
		</div>
		<div class="flex flex-1 flex-col items-center justify-center gap-10 pb-20">
			<div class="relative size-80" aria-hidden="true">
				<div class="orbit absolute inset-0">
					{#each around as picture, index (index)}
						<div
							class="absolute top-1/2 left-1/2 w-20"
							style:transform="translate(-50%, -50%) rotate({(index * 360) / around.length}deg)
							translateY(-130px) rotate({(index * -360) / around.length}deg)"
						>
							<div class="upright">
								<img
									src={picture}
									alt=""
									class="photo aspect-square w-full rounded-album bg-muted object-cover"
									style:--tilt="{index % 2 ? 7 : -7}deg"
									style:--turn="{index * 0.7}s"
									style:--rest={index % 3 ? 0.5 : 1}
								/>
							</div>
						</div>
					{/each}
				</div>
				<span class="wave absolute top-1/2 left-1/2 size-36 rounded-full border-2 border-primary"
				></span>
				<span
					class="absolute top-1/2 left-1/2 size-36 -translate-1/2 overflow-hidden rounded-full bg-muted ring-4 ring-primary"
				>
					{#if face}<img src={face} alt="" class="size-full object-cover" />{/if}
				</span>
			</div>
			<div class="flex flex-col items-center gap-2 px-6 text-center" role="status">
				<Dialog.Title class="text-xl font-semibold">{title}</Dialog.Title>
				<Dialog.Description>{m.faces_soon()}</Dialog.Description>
			</div>
		</div>
	</Dialog.Content>
</Dialog.Root>

<style>
	.photo {
		rotate: var(--tilt);
		opacity: var(--rest);
	}
	.wave {
		translate: -50% -50%;
		opacity: 0;
	}
	@media (prefers-reduced-motion: no-preference) {
		.orbit {
			animation: turn 16.8s linear infinite;
		}
		.upright {
			animation: turn 16.8s linear infinite reverse;
		}
		.photo {
			animation: look 4.2s ease-in-out var(--turn) infinite;
		}
		.wave {
			animation: wave 2.1s ease-out infinite;
		}
	}
	@keyframes turn {
		to {
			rotate: 360deg;
		}
	}
	@keyframes look {
		0%,
		34%,
		100% {
			opacity: 0.4;
			scale: 1;
		}
		14% {
			opacity: 1;
			scale: 1.14;
		}
	}
	@keyframes wave {
		from {
			opacity: 0.8;
			scale: 1;
		}
		to {
			opacity: 0;
			scale: 1.55;
		}
	}
</style>
