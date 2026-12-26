<script lang="ts">
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
	import { parseDate, type DateValue } from '@internationalized/date';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Calendar } from '#lib/components/ui/calendar/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { showDate } from './format';

	/** `value`: YYYY-MM-DD, or empty. */
	type Props = {
		id: string;
		value: string;
		disabled: boolean;
		onchange: (value: string) => void;
	};
	let { id, value, disabled, onchange }: Props = $props();
	let open = $state(false);
</script>

<Popover.Root bind:open>
	<Popover.Trigger {id} {disabled}>
		{#snippet child({ props })}
			<Button {...props} variant="outline" class="w-full justify-start bg-transparent font-normal">
				<CalendarDaysIcon data-icon="inline-start" />
				<span class={['truncate', !value && 'text-muted-foreground']}>
					{value ? showDate(value) : m.album_date_pick()}
				</span>
			</Button>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content class="w-auto p-0" align="start">
		<!-- Pressing the chosen day again takes the date away. -->
		<Calendar
			type="single"
			locale={getLocale()}
			value={value ? parseDate(value) : undefined}
			onValueChange={(next: DateValue | undefined) => {
				onchange(next?.toString() ?? '');
				open = false;
			}}
		/>
	</Popover.Content>
</Popover.Root>
