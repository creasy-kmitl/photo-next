<script lang="ts">
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import type { Snippet } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';

	let { children }: { children: Snippet } = $props();

	/** As wide as the fade at both ends, so that it never covers the current section. */
	const arrowRoom = 56;
	let row: HTMLElement | undefined;
	let more = $state({ left: false, right: false });
	function look() {
		if (!row) return;
		const { scrollLeft, scrollWidth, clientWidth } = row;
		// Browsers round these, so the end can be a pixel away.
		more = { left: scrollLeft > 1, right: scrollLeft < scrollWidth - clientWidth - 1 };
	}

	/** Not scrollIntoView(), which can move the page. */
	export function showCurrent() {
		const current = row?.querySelector('[aria-current]')?.getBoundingClientRect();
		if (!row || !current) return;
		const left = row.getBoundingClientRect().left + arrowRoom;
		const right = row.getBoundingClientRect().right - arrowRoom;
		if (current.right > right) row.scrollLeft += current.right - right;
		else if (current.left < left) row.scrollLeft += current.left - left;
	}
	const watch = (element: HTMLElement) => {
		row = element;
		showCurrent();
		// Its first report comes at once. The content is wider when its font is here.
		const observer = new ResizeObserver(look);
		observer.observe(element);
		observer.observe(element.firstElementChild!);
		return () => {
			observer.disconnect();
			row = undefined;
		};
	};

	function move(direction: -1 | 1) {
		if (!row) return;
		// What is cut off now shows in full after it.
		const distance = Math.max(row.clientWidth - 2 * arrowRoom, row.clientWidth / 2);
		row.scrollBy({
			left: direction * distance,
			behavior: prefersReducedMotion.current ? 'instant' : 'smooth'
		});
	}
</script>

<!-- Over the sections, so that nothing moves when they come and go. Phones show only the fade, because
     people swipe there. The keyboard goes from section to section by itself. -->
{#snippet edge(shown: boolean, side: 'left' | 'right')}
	{const Icon = $derived(side === 'left' ? ChevronLeftIcon : ChevronRightIcon)}
	<div
		class={[
			'pointer-events-none absolute inset-y-0 flex w-8 items-center from-background to-transparent transition-[opacity,visibility] duration-200 motion-reduce:transition-none sm:w-14 sm:from-60%',
			side === 'left'
				? '-left-4 bg-linear-to-r sm:-left-0.5 sm:pl-0.5'
				: 'right-0 justify-end bg-linear-to-l',
			// The arrow stays a little longer at the end: one press too many must not open a section.
			!shown && 'invisible opacity-0 delay-300'
		]}
	>
		<Button
			variant="outline"
			size="icon"
			class="pointer-events-auto size-8 bg-background max-sm:hidden"
			tabindex={-1}
			aria-label={side === 'left' ? m.sections_left() : m.sections_right()}
			onclick={() => move(side === 'left' ? -1 : 1)}
		>
			<Icon />
		</Button>
	</div>
{/snippet}

<div class="relative min-w-0 flex-1">
	<!-- `relative`, because the hidden text in it is absolute. Without it that text is not cut off with
	     the row, and the whole page scrolls sideways on phones. -->
	<nav
		{@attach watch}
		onscroll={look}
		aria-label={m.album_sections()}
		data-sveltekit-preload-data="tap"
		class="relative -my-1 -ml-4 scroll-px-14 [scrollbar-width:none] overflow-x-auto py-1 pl-4 sm:-ml-0.5 sm:pl-0.5"
	>
		<div class="flex w-max gap-2">{@render children()}</div>
	</nav>
	{@render edge(more.left, 'left')}
	{@render edge(more.right, 'right')}
</div>
