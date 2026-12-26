<script lang="ts">
	import { lessMotion, loadingPicture } from '#lib/loading-picture.js';
	import { m } from '#lib/paraglide/messages.js';
</script>

<div
	class="flex animate-in flex-col items-center gap-4 text-center duration-300 fade-in motion-reduce:animate-none"
>
	<picture>
		<source media={lessMotion} srcset={loadingPicture.still} />
		<img
			src={loadingPicture.moving}
			alt=""
			width="460"
			height="330"
			class="h-auto w-80 max-w-full sm:w-96"
		/>
	</picture>
	<p class="text-muted-foreground">{m.loading()}</p>
</div>
