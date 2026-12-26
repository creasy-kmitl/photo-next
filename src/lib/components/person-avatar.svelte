<script lang="ts">
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import { initial } from '#lib/initial.js';

	/** The profile picture of a person, or their initial. The name must be next to it. */
	type Props = { person: { name: string; avatarUrl: string | null }; class?: string };
	let { person, class: className }: Props = $props();
</script>

<Avatar.Root class={className} aria-hidden="true">
	{#if person.avatarUrl}
		<Avatar.Image src={person.avatarUrl} alt="" referrerpolicy="no-referrer" />
	{/if}
	<Avatar.Fallback class="text-[length:inherit] font-medium">
		{initial(person.name)}
	</Avatar.Fallback>
</Avatar.Root>
