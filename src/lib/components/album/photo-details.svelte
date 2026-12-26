<script lang="ts">
	import MapPinIcon from '@lucide/svelte/icons/map-pin';
	import UserRoundIcon from '@lucide/svelte/icons/user-round';
	import type { AlbumPhoto } from '#lib/album-photos.svelte.js';
	import { createApi } from '#lib/api.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	let { photo }: { photo: AlbumPhoto } = $props();

	const locale = getLocale() === 'th' ? 'th-TH' : 'en-GB';
	const time = new Intl.DateTimeFormat(locale, {
		dateStyle: 'long',
		timeStyle: 'short',
		timeZone: 'Asia/Bangkok'
	});
	const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });

	async function load(id: string) {
		const { data } = await createApi(location.origin).v1.photos({ photo: id }).get();
		return data;
	}
	const details = $derived(load(photo.id));

	const size = (bytes: number) =>
		bytes < 1_000_000
			? `${number.format(Math.max(1, Math.round(bytes / 1000)))} KB`
			: `${number.format(bytes / 1_000_000)} MB`;
	const exposure = (seconds: number) =>
		seconds < 0.4 ? `1/${Math.round(1 / seconds)} s` : `${number.format(seconds)} s`;
</script>

{#snippet row(label: string, value: string | undefined)}
	{#if value}
		<div class="flex flex-col gap-0.5">
			<dt class="text-xs text-muted-foreground">{label}</dt>
			<dd class="text-sm break-words">{value}</dd>
		</div>
	{/if}
{/snippet}

{#await details}
	<p class="text-sm text-muted-foreground" role="status">{m.loading()}</p>
{:then found}
	{#if found}
		{const { camera, location: place, uploader } = $derived(found)}
		<dl class="flex flex-col gap-4">
			{#if uploader}
				<div class="flex items-center gap-3">
					{#if uploader.avatarUrl}
						<img src={uploader.avatarUrl} alt="" class="size-10 rounded-full object-cover" />
					{:else}
						<span class="flex size-10 items-center justify-center rounded-full bg-muted">
							<UserRoundIcon class="size-5" />
						</span>
					{/if}
					<div class="flex min-w-0 flex-col gap-0.5">
						<dt class="text-xs text-muted-foreground">{m.photo_uploader()}</dt>
						<dd class="text-sm break-words">
							{uploader.name}
							{#if uploader.username}
								<span class="text-muted-foreground">@{uploader.username}</span>
							{/if}
						</dd>
					</div>
				</div>
			{/if}
			{@render row(m.photo_taken(), time.format(new Date(found.takenAt)))}
			{@render row(m.photo_camera(), camera.camera)}
			{@render row(m.photo_lens(), camera.lens)}
			{@render row(
				m.photo_settings(),
				[
					camera.focalLength && `${number.format(camera.focalLength)} mm`,
					camera.aperture && `f/${number.format(camera.aperture)}`,
					camera.exposure && exposure(camera.exposure),
					camera.iso && `ISO ${camera.iso}`
				]
					.filter(Boolean)
					.join(' · ')
			)}
			{@render row(
				m.photo_file(),
				[
					found.fileName,
					found.width && found.height && `${found.width} × ${found.height}`,
					size(found.size)
				]
					.filter(Boolean)
					.join(' · ')
			)}
			{#if place}
				<div class="flex flex-col gap-0.5">
					<dt class="text-xs text-muted-foreground">{m.photo_location()}</dt>
					<dd class="text-sm">
						<a
							href="https://www.google.com/maps?q={place.latitude},{place.longitude}"
							target="_blank"
							rel="noreferrer"
							class="inline-flex items-center gap-1.5 rounded-sm underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
						>
							<MapPinIcon class="size-4" />
							{m.photo_open_map()}
						</a>
					</dd>
				</div>
			{/if}
		</dl>
	{:else}
		<p class="text-sm text-muted-foreground">{m.error_failed()}</p>
	{/if}
{:catch}
	<p class="text-sm text-muted-foreground">{m.error_failed()}</p>
{/await}
