<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import ShareIcon from '@lucide/svelte/icons/share-2';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';

	type Props = {
		/** What is shared, for the app that it is shared to. */
		title: string;
		/** The address to share, from the root of the site. */
		href: string | undefined;
		variant: 'ghost' | 'outline';
		class?: string;
		/** Phones show only the icon. */
		iconOnPhones?: boolean;
	};
	let { title, href, variant, class: className, iconOnPhones = false }: Props = $props();

	/** Moves the icon to make room for text, so not where phones show the icon alone. */
	const iconPlace = $derived(iconOnPhones ? undefined : 'inline-start');

	let copiedHref = $state<string>();
	const copied = $derived(copiedHref !== undefined && copiedHref === href);
	let timer: ReturnType<typeof setTimeout> | undefined;

	/** Phones and tablets show their own list of apps to share to. Elsewhere the link is copied. */
	async function share() {
		if (!href) return;
		const from = href;
		const url = new URL(from, location.origin).href;
		if ('share' in navigator && matchMedia('(pointer: coarse)').matches) {
			try {
				return await navigator.share({ title, url });
			} catch (error) {
				// Closed without sharing, or pressed again while the list is still open.
				const { name } = error as DOMException;
				if (name === 'AbortError' || name === 'InvalidStateError') return;
			}
		}
		await navigator.clipboard.writeText(url);
		copiedHref = from;
		clearTimeout(timer);
		timer = setTimeout(() => (copiedHref = undefined), 2000);
	}
</script>

<div class="relative">
	<Button {variant} class={className} onclick={share}>
		{#if copied}
			<CheckIcon data-icon={iconPlace} />
		{:else}
			<ShareIcon data-icon={iconPlace} />
		{/if}
		<span class={{ 'max-sm:sr-only': iconOnPhones }}>{m.photo_share()}</span>
	</Button>
	<!-- Below the button, so that nothing around it moves. -->
	<div
		role="status"
		class="pointer-events-none absolute top-full left-1/2 z-10 mt-2 -translate-x-1/2"
	>
		{#if copied}
			<p
				class="rounded-md bg-popover px-3 py-1.5 text-sm whitespace-nowrap text-popover-foreground shadow-md ring-1 ring-foreground/10"
			>
				{m.photo_link_copied()}
			</p>
		{/if}
	</div>
</div>
