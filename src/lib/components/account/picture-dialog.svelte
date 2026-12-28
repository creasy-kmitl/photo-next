<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import XIcon from '@lucide/svelte/icons/x';
	import ZoomInIcon from '@lucide/svelte/icons/zoom-in';
	import ZoomOutIcon from '@lucide/svelte/icons/zoom-out';
	import framing from '#lib/assets/framing.svg';
	import framingStill from '#lib/assets/framing-still.svg';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Slider } from '#lib/components/ui/slider/index.js';
	import { closestZoom, moveCrop, widestCrop, zoomCrop, zoomOf } from '#lib/crop.js';
	import { m } from '#lib/paraglide/messages.js';

	type Props = {
		/** The picture to cut. The dialog is open while there is one. */
		file: File | undefined;
		/** Gets a square JPEG. The dialog waits for it, and stays open when it returns false. */
		onsave: (picture: Blob) => Promise<boolean>;
		/** The file is not a picture that this browser can open. */
		onunreadable: () => void;
	};
	let { file = $bindable(), onsave, onunreadable }: Props = $props();

	/** Pixels on each side. Enough for the largest place that shows it, on a sharp screen. */
	const largest = 512;

	const address = $derived(file && URL.createObjectURL(file));
	$effect(() => {
		const old = address;
		return () => old && URL.revokeObjectURL(old);
	});

	let image = $state<HTMLImageElement>();
	let picture = $state.raw({ width: 1, height: 1 });
	let crop = $state.raw(widestCrop({ width: 1, height: 1 }));
	let ready = $state(false);
	let saving = $state(false);
	let failed = $state(false);

	const percent = (part: number) => `${(part / crop.size) * 100}%`;

	function start() {
		if (!image) return;
		picture = { width: image.naturalWidth, height: image.naturalHeight };
		crop = widestCrop(picture);
		failed = false;
		ready = true;
	}

	function close() {
		file = undefined;
		ready = false;
	}

	// One finger or the mouse moves the picture. Two fingers also zoom.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- nothing on the page shows it
	const fingers = new Map<number, { x: number; y: number }>();
	const spread = () => {
		const [a, b] = [...fingers.values()];
		return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
	};
	function drag(event: PointerEvent & { currentTarget: HTMLElement }) {
		const last = fingers.get(event.pointerId);
		if (!last) return;
		const side = event.currentTarget.clientWidth * fingers.size;
		crop = moveCrop(
			crop,
			picture,
			(last.x - event.clientX) / side,
			(last.y - event.clientY) / side
		);
		const before = spread();
		fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
		if (before) crop = zoomCrop(crop, picture, (zoomOf(crop, picture) * spread()) / before);
	}
	const lift = (event: PointerEvent) => fingers.delete(event.pointerId);

	const step = 0.05;
	const arrows: Record<string, [number, number]> = {
		ArrowLeft: [-step, 0],
		ArrowRight: [step, 0],
		ArrowUp: [0, -step],
		ArrowDown: [0, step]
	};
	function pressArrow(event: KeyboardEvent) {
		const direction = arrows[event.key];
		if (!direction) return;
		event.preventDefault();
		crop = moveCrop(crop, picture, ...direction);
	}

	async function save() {
		if (!image) return;
		saving = true;
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = Math.min(largest, Math.round(crop.size));
		const context = canvas.getContext('2d')!;
		// JPEG has no see-through parts, and Safari cannot make WebP.
		context.fillStyle = 'white';
		context.fillRect(0, 0, canvas.width, canvas.height);
		context.imageSmoothingQuality = 'high';
		const { x, y, size } = crop;
		context.drawImage(image, x, y, size, size, 0, 0, canvas.width, canvas.height);
		const cut = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.9));
		failed = !cut || !(await onsave(cut));
		saving = false;
		if (!failed) close();
	}
</script>

<Dialog.Root bind:open={() => Boolean(file), (open) => !open && !saving && close()}>
	<Dialog.Content
		showCloseButton={false}
		class="max-h-dvh overflow-x-hidden overflow-y-auto sm:max-w-sm"
	>
		<DialogPicture picture={{ moving: framing, still: framingStill }} low />
		<Dialog.Header>
			<Dialog.Title>{m.picture_crop()}</Dialog.Title>
			<Dialog.Description class="sr-only">{m.picture_crop_help()}</Dialog.Description>
		</Dialog.Header>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
		<div
			role="application"
			tabindex="0"
			aria-label={m.picture_crop_help()}
			class="relative aspect-square w-full cursor-grab touch-none overflow-hidden rounded-2xl bg-muted outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing"
			onkeydown={pressArrow}
			onpointerdown={(event) => {
				event.currentTarget.setPointerCapture(event.pointerId);
				fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
			}}
			onpointermove={drag}
			onpointerup={lift}
			onpointercancel={lift}
			onwheel={(event) => {
				event.preventDefault();
				crop = zoomCrop(crop, picture, zoomOf(crop, picture) * Math.exp(-event.deltaY / 300));
			}}
		>
			{#if address}
				<img
					bind:this={image}
					src={address}
					alt=""
					draggable="false"
					class={['absolute max-w-none', !ready && 'invisible']}
					style:width={percent(picture.width)}
					style:height={percent(picture.height)}
					style:left={percent(-crop.x)}
					style:top={percent(-crop.y)}
					onload={start}
					onerror={() => {
						close();
						onunreadable();
					}}
				/>
			{/if}
			<!-- Darkens what is outside the circle. -->
			<div
				class="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_100vmax_rgb(0_0_0/0.5)] ring-2 ring-white"
			></div>
		</div>
		<div class="flex items-center gap-3 text-muted-foreground">
			<ZoomOutIcon class="size-4 shrink-0" />
			<Slider
				type="single"
				min={1}
				max={closestZoom}
				step={0.01}
				thumbLabel={m.picture_zoom()}
				bind:value={
					() => zoomOf(crop, picture), (zoom: number) => (crop = zoomCrop(crop, picture, zoom))
				}
			/>
			<ZoomInIcon class="size-4 shrink-0" />
		</div>
		<div role="alert" class="text-sm text-destructive empty:hidden">
			{failed ? m.save_failed() : ''}
		</div>
		<div class="grid auto-cols-fr grid-flow-col gap-3">
			<Button variant="outline" disabled={saving} onclick={close}>
				<XIcon data-icon="inline-start" />
				{m.cancel()}
			</Button>
			<Button disabled={!ready || saving} onclick={save}>
				<ButtonIcon icon={CheckIcon} busy={saving} />
				{m.picture_use()}
			</Button>
		</div>
	</Dialog.Content>
</Dialog.Root>
