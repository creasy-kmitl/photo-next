<script lang="ts">
	import type { Locale } from '#lib/paraglide/runtime.js';

	let { locale }: { locale: Locale } = $props();

	const circle = $props.id();
</script>

<!-- Drawn here because Windows shows flag emoji as plain letters. -->
<svg viewBox="0 0 30 30" class="size-5" aria-hidden="true">
	<clipPath id={circle}><circle cx="15" cy="15" r="15" /></clipPath>
	<g clip-path="url(#{circle})">
		{#if locale === 'th'}
			<path fill="#a51931" d="M0 0h30v30H0z" />
			<path fill="#f4f5f8" d="M0 5h30v20H0z" />
			<path fill="#2d2a4a" d="M0 10h30v10H0z" />
		{:else}
			<path fill="#012169" d="M0 0h30v30H0z" />
			<path stroke="#fff" stroke-width="6" d="M0 0l30 30M30 0L0 30" />
			<path stroke="#c8102e" stroke-width="2.5" d="M0 0l30 30M30 0L0 30" />
			<path stroke="#fff" stroke-width="10" d="M15 0v30M0 15h30" />
			<path stroke="#c8102e" stroke-width="6" d="M15 0v30M0 15h30" />
		{/if}
	</g>
	<circle cx="15" cy="15" r="14.5" fill="none" stroke="currentColor" opacity=".15" />
</svg>
