<script lang="ts">
	import MovingPicture from './moving-picture.svelte';

	/**
	 * The top of a dialog, as wide as the dialog and up to its edges. The content of the dialog needs
	 * `max-h-dvh overflow-x-hidden overflow-y-auto`, for its round corners and for low screens.
	 */
	type Props = {
		picture: { moving: string; still: string };
		/** For a dialog with a form or a list, where a high picture leaves too little room. */
		low?: boolean;
	};
	let { picture, low = false }: Props = $props();
</script>

<div class="-mx-6 -mt-6">
	<MovingPicture {picture} class={['w-full', low ? 'aspect-480/130' : 'aspect-480/230']} />
</div>
