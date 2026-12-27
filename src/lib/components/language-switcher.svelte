<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale, locales, setLocale } from '#lib/paraglide/runtime.js';

	const names: Record<(typeof locales)[number], string> = { th: 'ไทย', en: 'English' };
</script>

<div role="group" aria-label={m.language()} class="flex gap-1">
	{#each locales as locale (locale)}
		<Button
			size="sm"
			variant={locale === getLocale() ? 'secondary' : 'ghost'}
			aria-pressed={locale === getLocale()}
			lang={locale}
			onclick={() => setLocale(locale)}
		>
			{names[locale]}
		</Button>
	{/each}
</div>
