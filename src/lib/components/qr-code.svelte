<script lang="ts">
	import { encode } from 'uqr';

	/**
	 * A QR code, drawn here and not by another website. It fills its box to the edge, so leave white
	 * around it: an eighth of its width is enough for every phone to find it.
	 */
	let { text, label }: { text: string; label: string } = $props();

	const code = $derived(encode(text, { ecc: 'M', border: 0 }));
	const path = $derived(
		code.data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ''))).join('')
	);
</script>

<svg
	viewBox="0 0 {code.size} {code.size}"
	role="img"
	aria-label={label}
	shape-rendering="crispEdges"
	class="size-full"
>
	<path d={path} fill="#000" />
</svg>
