<script lang="ts">
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import Flag from '#lib/components/flag.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale, locales, setLocale, type Locale } from '#lib/paraglide/runtime.js';

	/** `small` is for the footer. */
	let { small = false }: { small?: boolean } = $props();

	const names: Record<Locale, string> = { th: 'ไทย', en: 'English' };
	const current = getLocale();
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="ghost" size={small ? 'sm' : 'default'} class="gap-1.5">
				<Flag locale={current} />
				<span class="sr-only">{m.language()}</span>
				{names[current]}
				<ChevronDownIcon data-icon="inline-end" />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<!-- A solid background: the theme's see-through one lets page text show behind the names. -->
	<DropdownMenu.Content align="end" class="min-w-40 bg-popover">
		<DropdownMenu.RadioGroup value={current} aria-label={m.language()}>
			{#each locales as locale (locale)}
				<DropdownMenu.RadioItem
					value={locale}
					lang={locale}
					closeOnSelect
					onSelect={() => setLocale(locale)}
				>
					<Flag {locale} />
					{names[locale]}
				</DropdownMenu.RadioItem>
			{/each}
		</DropdownMenu.RadioGroup>
	</DropdownMenu.Content>
</DropdownMenu.Root>
