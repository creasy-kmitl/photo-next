<script lang="ts">
	import { cutFace, faceSquare } from '#lib/face-pictures.js';
	import { m } from '#lib/paraglide/messages.js';

	/** Frames over the faces of a photo, with the rest of it darker. Lies exactly over the photo. */
	type Props = {
		faces: { x: number; y: number; width: number; height: number }[];
		/** The width of the photo divided by its height. */
		ratio: number;
		/** The address of the photo, to cut the chosen face out of. */
		picture: string;
		onchoose: (face: number, picture: string) => void;
	};
	let { faces, ratio, picture, onchoose }: Props = $props();
	const id = $props.id();

	const squares = $derived(faces.map((face) => faceSquare(face, ratio)));

	async function choose(place: number) {
		const image = new Image();
		image.src = picture;
		await image.decode().catch(() => undefined);
		onchoose(place, image.naturalWidth ? cutFace(image, squares[place]) : '');
	}

	/** A finger does not hit the small faces of a group, so the nearest one within reach counts. */
	const reach = 32;
	function press(event: MouseEvent & { currentTarget: HTMLElement }) {
		const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
		const distances = squares.map((square) => {
			const away = (at: number, start: number, size: number) =>
				Math.max(start - at, at - start - size, 0);
			const x = away(event.clientX - left, square.left * width, square.width * width);
			const y = away(event.clientY - top, square.top * height, square.height * height);
			const middle = Math.hypot(
				event.clientX - left - (square.left + square.width / 2) * width,
				event.clientY - top - (square.top + square.height / 2) * height
			);
			return { away: Math.hypot(x, y), middle };
		});
		const near = distances
			.map((distance, place) => ({ ...distance, place }))
			.filter(({ away }) => away <= reach)
			.sort((a, b) => a.away - b.away || a.middle - b.middle);
		if (near.length) void choose(near[0].place);
	}
</script>

<!-- The buttons in it are for the keyboard and for screen readers. A press anywhere counts here. -->
<div class="absolute inset-0 overflow-hidden" role="presentation" onclick={press}>
	<svg viewBox="0 0 {100 * ratio} 100" class="absolute inset-0 size-full" aria-hidden="true">
		<mask id="{id}-faces">
			<rect width={100 * ratio} height="100" fill="white" />
			{#each squares as { left, top, height }, place (place)}
				<rect
					x={left * 100 * ratio}
					y={top * 100}
					width={height * 100}
					height={height * 100}
					rx={height * 24}
					fill="black"
				/>
			{/each}
		</mask>
		<rect width={100 * ratio} height="100" fill="black" opacity="0.62" mask="url(#{id}-faces)" />
	</svg>
	{#each squares as { left, top, width, height }, place (place)}
		<button
			type="button"
			aria-label={m.faces_this_one({ number: place + 1 })}
			class={[
				'absolute cursor-pointer rounded-[24%] border-white outline-none focus-visible:ring-3 focus-visible:ring-primary',
				width < 0.05 ? 'border' : 'border-2 sm:border-3'
			]}
			style:left="{left * 100}%"
			style:top="{top * 100}%"
			style:width="{width * 100}%"
			style:height="{height * 100}%"
			onclick={(event) => {
				event.stopPropagation();
				void choose(place);
			}}
		></button>
	{/each}
</div>
