<script lang="ts">
	import type { HTMLImgAttributes } from 'svelte/elements';
	import { lessMotion } from '#lib/less-motion.js';

	/** A decoration that moves, with a still picture for people who ask for less motion. */
	let {
		picture,
		...rest
	}: { picture: { moving: string; still: string } } & Omit<HTMLImgAttributes, 'src' | 'alt'> =
		$props();
</script>

<picture class="contents">
	<source media={lessMotion} srcset={picture.still} />
	<img src={picture.moving} alt="" {...rest} />
</picture>
