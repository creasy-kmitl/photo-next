<script lang="ts">
	import PersonAvatar from '#lib/components/person-avatar.svelte';
	import { m } from '#lib/paraglide/messages.js';

	/** Who took a photo: the profile picture, with the name on the second line beside it. */
	type Props = {
		person: { name: string; avatarUrl: string | null };
		class?: string;
		avatarClass?: string;
		labelClass?: string;
	};
	let { person, class: className, avatarClass, labelClass }: Props = $props();
</script>

<span class={['flex min-w-0 items-center gap-2 leading-tight', className]}>
	<PersonAvatar {person} class={avatarClass} />
	<span class="flex min-w-0 flex-col">
		<span class={['truncate', labelClass]}>{m.photo_credit()}</span>
		<span class="truncate font-medium">{person.name}</span>
	</span>
</span>
