<script lang="ts">
	import ImageUpIcon from '@lucide/svelte/icons/image-up';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { photoFiles } from '#lib/photo-type.js';
	import { uploads, type UploadTarget } from '#lib/uploads.svelte.js';

	/** `to`: where the photos go. */
	type Props = { to: UploadTarget; disabled?: boolean };
	let { to, disabled }: Props = $props();
	let input = $state<HTMLInputElement>();

	function choose(event: Event & { currentTarget: HTMLInputElement }) {
		const files = [...(event.currentTarget.files ?? [])];
		// So that choosing the same files again counts as a change.
		event.currentTarget.value = '';
		void uploads.add(to, files);
	}
</script>

<Button {disabled} onclick={() => input?.click()}>
	<ImageUpIcon data-icon="inline-start" />
	{m.upload()}
</Button>
<input bind:this={input} type="file" multiple accept={photoFiles} hidden onchange={choose} />
