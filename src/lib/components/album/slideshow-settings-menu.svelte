<script lang="ts">
	import PanelBottomIcon from '@lucide/svelte/icons/panel-bottom';
	import SettingsIcon from '@lucide/svelte/icons/settings-2';
	import TimerIcon from '@lucide/svelte/icons/timer';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { slideshowTimes, type SlideshowSettings } from '#lib/slideshow-settings.js';

	/** How long each photo stays in the slideshow, and whether the badge is below it. */
	type Props = {
		settings: SlideshowSettings;
		open: boolean;
		onchange: (settings: SlideshowSettings) => void;
	};
	let { settings, open = $bindable(), onchange }: Props = $props();
</script>

<DropdownMenu.Root bind:open>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="ghost" class="max-sm:w-9 max-sm:px-0">
				<SettingsIcon />
				<span class="max-sm:sr-only">{m.slideshow_settings()}</span>
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<!-- A solid background, as in the language menu. -->
	<DropdownMenu.Content align="end" side="top" class="dark min-w-44 bg-popover">
		<DropdownMenu.RadioGroup value={String(settings.seconds)} aria-label={m.slideshow_time()}>
			<DropdownMenu.Label aria-hidden="true">{m.slideshow_time()}</DropdownMenu.Label>
			{#each slideshowTimes as seconds (seconds)}
				<DropdownMenu.RadioItem
					value={String(seconds)}
					closeOnSelect
					onSelect={() => onchange({ ...settings, seconds })}
				>
					<TimerIcon />
					{m.slideshow_seconds({ seconds })}
				</DropdownMenu.RadioItem>
			{/each}
		</DropdownMenu.RadioGroup>
		<DropdownMenu.Separator />
		<DropdownMenu.CheckboxItem
			closeOnSelect
			bind:checked={() => settings.badge, (badge) => onchange({ ...settings, badge })}
		>
			<PanelBottomIcon />
			{m.slideshow_badge()}
		</DropdownMenu.CheckboxItem>
	</DropdownMenu.Content>
</DropdownMenu.Root>
