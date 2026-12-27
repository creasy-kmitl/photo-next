<script lang="ts">
	import { page } from '$app/state';
	import siteCard from '#lib/assets/link-card.jpg';
	import { cardHeight, cardWidth } from '#lib/link-card.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { pageTitle, siteName } from '#lib/site-name.js';

	type Picture = { url: string; width: number; height: number };
	type Props = {
		/** Left out on the home page. */
		title?: string;
		description: string;
		/** The one address that search engines should list this page under, from the root of the site. */
		path: string;
		/** The address of what a link shows, when that is only a part of the page. */
		sharedPath?: string;
		/** What other apps show with a link. The site's own picture, if left out. */
		picture?: Picture;
		/** Whether search engines may list the page. */
		listed?: boolean;
		/** Whether the page is only for staff, so that nothing about it is for other apps. */
		hidden?: boolean;
	};
	let {
		title,
		description,
		path,
		sharedPath = path,
		picture = { url: siteCard, width: cardWidth, height: cardHeight },
		listed = true,
		hidden = false
	}: Props = $props();

	const absolute = (path: string) => new URL(path, page.url.origin).href;
</script>

<!-- The title, and what search engines and the previews of links in other apps read. -->
<svelte:head>
	<title>{pageTitle(title)}</title>
	{#if listed && !hidden}
		<link rel="canonical" href={absolute(path)} />
	{:else}
		<meta name="robots" content="noindex" />
	{/if}
	{#if !hidden}
		<meta name="description" content={description} />
		<meta property="og:type" content="website" />
		<meta property="og:site_name" content={siteName} />
		<meta property="og:title" content={title ?? siteName} />
		<meta property="og:description" content={description} />
		<meta property="og:url" content={absolute(sharedPath)} />
		<meta property="og:locale" content={getLocale() === 'th' ? 'th_TH' : 'en_GB'} />
		<meta property="og:image" content={absolute(picture.url)} />
		<meta property="og:image:width" content={String(picture.width)} />
		<meta property="og:image:height" content={String(picture.height)} />
		<meta property="og:image:alt" content={title ?? siteName} />
		<meta name="twitter:card" content="summary_large_image" />
	{/if}
</svelte:head>
