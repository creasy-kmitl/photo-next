<script lang="ts">
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import type { StudioPhoto } from './types';

	type Props = {
		photo: StudioPhoto;
		/** Its place in the list, from 0. */
		index: number;
		selecting: boolean;
		selected: boolean;
		/** The menu of a right click is open for this photo alone. */
		aimed: boolean;
		onpress: (event: MouseEvent) => void;
		/** Its checkbox was changed with the keyboard. */
		ontoggle: () => void;
		ondragstart: (event: DragEvent) => void;
	};
	let { photo, index, selecting, selected, aimed, onpress, ontoggle, ondragstart }: Props =
		$props();
</script>

<li role="presentation" onclickcapture={onpress}>
	<label
		draggable="true"
		{ondragstart}
		data-photo={photo.id}
		title={photo.name}
		class={[
			'group relative block aspect-square cursor-pointer scroll-m-3 overflow-hidden rounded-lg bg-muted has-focus-visible:ring-3 has-focus-visible:ring-foreground',
			selected && 'outline-2 outline-offset-2 outline-primary',
			aimed && 'outline-2 outline-offset-2 outline-foreground'
		]}
	>
		{#if photo.thumbUrl}
			<img
				src={photo.thumbUrl}
				alt=""
				draggable="false"
				loading={index < 24 ? 'eager' : 'lazy'}
				decoding="async"
				class={[
					'size-full object-cover transition duration-200 motion-reduce:transition-none',
					selected ? 'scale-110' : !selecting && 'group-hover:brightness-90'
				]}
			/>
		{/if}
		<Checkbox
			bind:checked={() => selected, ontoggle}
			aria-label={photo.name}
			class={[
				'absolute top-1.5 left-1.5 size-5.5 rounded-full border-white bg-black/30 shadow-sm focus-visible:ring-0',
				!selecting &&
					'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100'
			]}
		/>
	</label>
</li>
