<script lang="ts">
	import CameraIcon from '@lucide/svelte/icons/camera';
	import XIcon from '@lucide/svelte/icons/x';
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import seeking from '#lib/assets/seeking.svg';
	import seekingStill from '#lib/assets/seeking-still.svg';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import { cutFace } from '#lib/face-pictures.js';
	import { likeness, meanVector, type Face } from '#lib/faces/find.js';
	import { prepareReader, readFaces, toBase64 } from '#lib/faces/reader.js';
	import { searchFaces, type FoundAlbum, type SearchProblem } from '#lib/found-faces.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import Searching from './searching.svelte';

	/** Make a new one for every search, and take it away when it closes. */
	type Props = {
		/** Slug of the only album to search. All of them if left out. */
		album?: string;
		/** The albums that are searched, when it is all of them. */
		albums?: { total: number; covers: string[] };
		/** Some photos of what is searched, for the wait. */
		pictures: string[];
		onfound: (albums: FoundAlbum[], face: string) => void;
		/** The person is not logged in any more. */
		onlogin: () => void;
		onclose: () => void;
	};
	let { album, albums, pictures, onfound, onlogin, onclose }: Props = $props();
	const id = $props.id();

	let step = $state<'ask' | 'camera' | 'searching'>('ask');
	let agreed = $state(false);
	let agreementMissing = $state(false);
	let problem = $state('');
	let face = $state('');
	let stream = $state.raw<MediaStream>();
	/** The picture of the camera is there. */
	let seeing = $state(false);

	let gone = false;
	onMount(() => {
		// While people read, so that nobody waits for it later. The search tells when it fails.
		prepareReader().catch(() => undefined);
		return () => {
			gone = true;
			closeCamera();
		};
	});
	function closeCamera() {
		for (const track of stream?.getTracks() ?? []) track.stop();
		stream = undefined;
		seeing = false;
	}

	async function openCamera() {
		agreementMissing = !agreed;
		if (!agreed) return;
		step = 'camera';
		problem = '';
		closeCamera();
		try {
			const opened = await navigator.mediaDevices.getUserMedia({
				video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }
			});
			if (gone) for (const track of opened.getTracks()) track.stop();
			else stream = opened;
		} catch {
			// Also when the browser has no camera to offer, or nothing like this at all.
			problem = m.faces_camera_failed();
		}
	}

	let video: HTMLVideoElement | undefined;
	const show = (element: HTMLVideoElement) => {
		video = element;
		element.srcObject = stream ?? null;
		// Without it some phones show only the first picture.
		void element.play().catch(() => undefined);
	};

	const wait = (time: number) => new Promise((done) => setTimeout(done, time));
	const canvasOf = (video: HTMLVideoElement) => {
		const canvas = document.createElement('canvas');
		canvas.width = video.videoWidth;
		canvas.height = video.videoHeight;
		canvas.getContext('2d')?.drawImage(video, 0, 0);
		return canvas;
	};
	const problems: Record<SearchProblem, () => string> = {
		login: m.faces_login,
		suspended: m.account_suspended,
		'too-many': m.faces_too_many,
		failed: m.faces_failed
	};

	/** A few pictures of a moment, because a face is told apart better by several than by one. */
	async function takePictures() {
		const taken: HTMLCanvasElement[] = [];
		for (let i = 0; i < 3; i++) {
			if (i) await wait(120);
			if (video?.videoWidth) taken.push(canvasOf(video));
		}
		return taken;
	}

	let taking = $state(false);
	async function search() {
		problem = '';
		taking = true;
		const taken = await takePictures();
		taking = false;
		if (gone || !taken.length) return;
		const { width, height } = taken[0];
		const frame = frameIn(taken[0]);
		const side = 0.72 * frame.square;
		face = cutFace(taken[0], {
			left: (frame.x - side / 2) / width,
			top: (frame.y - side / 2) / height,
			width: side / width
		});
		step = 'searching';
		// A screen that flashes past looks like something went wrong.
		const [answer] = await Promise.all([look(taken), wait(1200)]);
		if (gone || step !== 'searching') return;
		if ('albums' in answer) onfound(answer.albums, face);
		else if (answer.problem === 'login') onlogin();
		else {
			problem = answer.problem === 'no-face' ? m.faces_no_face() : problems[answer.problem]();
			step = 'camera';
		}
	}

	/** The middle of the frame in pixels. The page shows only the square in the middle of a picture. */
	function frameIn({ width, height }: HTMLCanvasElement) {
		const square = Math.min(width, height);
		return { square, x: width / 2, y: (height - square) / 2 + 0.46 * square };
	}
	/** The face in the frame, also when someone else is in the picture. */
	function inFrame(faces: Face[], canvas: HTMLCanvasElement) {
		const { square, x, y } = frameIn(canvas);
		const away = (face: Face) =>
			Math.hypot(
				(face.x + face.width / 2) * canvas.width - x,
				(face.y + face.height / 2) * canvas.height - y
			);
		// The largest first, so that nobody far behind them counts.
		const inside = faces.find((face) => away(face) < 0.32 * square);
		return inside ?? faces.toSorted((a, b) => away(a) - away(b)).at(0);
	}

	async function look(
		taken: HTMLCanvasElement[]
	): Promise<{ albums: FoundAlbum[] } | { problem: SearchProblem | 'no-face' }> {
		try {
			const vectors: Int8Array[] = [];
			for (const canvas of taken) {
				const faces = await readFaces(await createImageBitmap(canvas), [960, 320]);
				const vector = inFrame(faces, canvas)?.vector;
				// Not when someone else came into the frame meanwhile.
				if (vector && (!vectors.length || likeness(vectors[0], vector) > 0.4)) vectors.push(vector);
			}
			if (!vectors.length) return { problem: 'no-face' };
			if (gone) return { problem: 'failed' };
			return await searchFaces({ album, vector: toBase64(meanVector(vectors)) });
		} catch (error) {
			console.error(error);
			return { problem: 'failed' };
		}
	}

	const close = (open: boolean) => !open && onclose();
	const more = $derived(albums ? albums.total - Math.min(4, albums.covers.length) : 0);
</script>

{#snippet agreement()}
	<Field.Field
		orientation="horizontal"
		class="items-start! rounded-xl border p-3"
		data-invalid={agreementMissing}
	>
		<Checkbox
			id="{id}-agreed"
			bind:checked={() => agreed, (checked) => ((agreed = checked), (agreementMissing = false))}
			aria-invalid={agreementMissing}
			class="mt-0.5"
		/>
		<Field.Content>
			<Field.Label for="{id}-agreed" class="leading-relaxed font-normal">
				{m.faces_consent()}
			</Field.Label>
			<a
				href="{resolve('/privacy')}#faces"
				target="_blank"
				class="self-start rounded-sm text-sm text-muted-foreground underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				{m.faces_read_more()}
			</a>
			{#if agreementMissing}<Field.Error>{m.faces_consent_missing()}</Field.Error>{/if}
		</Field.Content>
	</Field.Field>
{/snippet}

{#if step === 'searching'}
	<Searching
		title={albums
			? m.faces_searching_albums({
					albums: m.faces_albums({ count: albums.total, text: String(albums.total) })
				})
			: m.faces_searching()}
		{face}
		{pictures}
		{onclose}
	/>
{:else if step === 'ask' && albums}
	<Dialog.Root open onOpenChange={close}>
		<Dialog.Content
			showCloseButton={false}
			class="max-h-dvh overflow-x-hidden overflow-y-auto sm:max-w-sm"
		>
			<DialogPicture picture={{ moving: seeking, still: seekingStill }} low />
			<Dialog.Header>
				<Dialog.Title>{m.faces_home()}</Dialog.Title>
				<Dialog.Description>{m.faces_once()}</Dialog.Description>
			</Dialog.Header>
			<div class="flex flex-col gap-3 rounded-xl bg-muted p-3">
				{#if albums.covers.length}
					<div class="flex items-center">
						{#each albums.covers.slice(0, 4) as cover, index (cover)}
							<img
								src={cover}
								alt=""
								class={['size-11 rounded-lg object-cover ring-2 ring-muted', index && '-ml-2']}
							/>
						{/each}
						{#if more > 0}
							<span class="ml-2.5 text-sm text-muted-foreground">
								{m.faces_more_albums({ count: more })}
							</span>
						{/if}
					</div>
				{/if}
				<p class="text-sm leading-relaxed font-medium">{m.faces_only()}</p>
			</div>
			{@render agreement()}
			<div class="grid auto-cols-fr grid-flow-col gap-3">
				<Dialog.Close>
					{#snippet child({ props })}
						<Button {...props} variant="outline">
							<XIcon data-icon="inline-start" />
							{m.photo_close()}
						</Button>
					{/snippet}
				</Dialog.Close>
				<Button onclick={openCamera}>
					<CameraIcon data-icon="inline-start" />
					{m.faces_open_camera()}
				</Button>
			</div>
		</Dialog.Content>
	</Dialog.Root>
{:else}
	<Sheet.Root open onOpenChange={close}>
		<!-- On larger screens it is as wide as a phone. -->
		<Sheet.Content
			side="bottom"
			class="max-h-dvh gap-5 overflow-y-auto rounded-t-3xl p-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:mx-auto sm:max-w-md"
		>
			<Sheet.Header class="p-0 pr-10">
				<Sheet.Title class="text-lg">
					{albums ? m.faces_home() : m.faces_mine_find()}
				</Sheet.Title>
				<Sheet.Description>
					{step === 'ask' ? m.faces_album_hint() : m.faces_look()}
				</Sheet.Description>
			</Sheet.Header>
			{#if step === 'ask'}
				{@render agreement()}
				<Button size="lg" onclick={openCamera}>
					<CameraIcon data-icon="inline-start" />
					{m.faces_open_camera()}
				</Button>
			{:else}
				<div
					class="relative mx-auto aspect-square w-full max-w-[60dvh] overflow-hidden rounded-2xl bg-muted"
				>
					{#if stream}
						<!-- Turned around like a mirror, or people move the wrong way. -->
						<video
							{@attach show}
							autoplay
							playsinline
							muted
							disablepictureinpicture
							onloadeddata={() => (seeing = true)}
							class="absolute inset-0 size-full -scale-x-100 object-cover"
						></video>
						<div
							class="absolute top-[46%] left-1/2 aspect-4/5 w-[64%] -translate-1/2 rounded-[50%] border-3 border-primary shadow-[0_0_0_100vmax_rgb(0_0_0/0.45)]"
						></div>
					{/if}
				</div>
				{#if problem}<p class="text-sm text-destructive" role="alert">{problem}</p>{/if}
				{#if problem && !stream}
					<Button size="lg" onclick={openCamera}>
						<CameraIcon data-icon="inline-start" />
						{m.faces_open_camera()}
					</Button>
				{:else}
					<Button size="lg" disabled={!seeing || taking} onclick={search}>
						<ButtonIcon icon={CameraIcon} busy={taking} />
						{m.faces_shoot()}
					</Button>
				{/if}
			{/if}
		</Sheet.Content>
	</Sheet.Root>
{/if}
