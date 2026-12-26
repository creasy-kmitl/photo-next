<script lang="ts">
	import type { Map as MapLibre } from 'maplibre-gl';
	import MinusIcon from '@lucide/svelte/icons/minus';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Map, MapMarker, MarkerContent } from '#lib/components/ui/map/index.js';
	import { m } from '#lib/paraglide/messages.js';

	/**
	 * A small map with a dot where the photo was taken. Not there at all when it cannot be shown.
	 * It is light on the dark sheet too, because the dark maps hardly show any names of places.
	 */
	let { latitude, longitude }: { latitude: number; longitude: number } = $props();

	let map = $state.raw<MapLibre | null>(null);
	let failed = $state(false);

	const options = {
		// The wheel and one finger scroll the details, not the map. Two fingers move and zoom it.
		scrollZoom: false,
		dragPan: !matchMedia('(pointer: coarse)').matches,
		dragRotate: false,
		touchPitch: false,
		attributionControl: { compact: false }
	};
	const zoom = (by: 1 | -1) => map?.zoomTo(map.getZoom() + by, { duration: 300 });
</script>

{#if !failed}
	<div
		role="group"
		aria-label={m.photo_map()}
		class="relative h-48 overflow-hidden rounded-xl border bg-muted [&_.maplibregl-ctrl-attrib]:text-[0.625rem] [&_.maplibregl-ctrl-attrib]:text-black"
	>
		<Map
			bind:map
			theme="light"
			center={[longitude, latitude]}
			zoom={15}
			{options}
			onfail={() => (failed = true)}
		>
			<MapMarker {longitude} {latitude}>
				<MarkerContent>
					<!-- The map is always light, so this does not follow the theme. -->
					<div class="size-4 rounded-full border-2 border-white bg-black shadow-md"></div>
				</MarkerContent>
			</MapMarker>
		</Map>
		<div class="absolute top-2 right-2 flex flex-col gap-1">
			<Button
				variant="secondary"
				size="icon-sm"
				aria-label={m.map_zoom_in()}
				onclick={() => zoom(1)}
			>
				<PlusIcon />
			</Button>
			<Button
				variant="secondary"
				size="icon-sm"
				aria-label={m.map_zoom_out()}
				onclick={() => zoom(-1)}
			>
				<MinusIcon />
			</Button>
		</div>
	</div>
{/if}
