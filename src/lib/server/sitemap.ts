/** The pages that search engines should know about: the home page and every published album. */
export function sitemap(origin: string, albums: { slug: string; changedAt: Date }[]) {
	const pages = albums.map(
		({ slug, changedAt }) =>
			`<url><loc>${origin}/album/${encodeURIComponent(slug)}</loc><lastmod>${changedAt.toISOString()}</lastmod></url>`
	);
	return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[`<url><loc>${origin}/</loc></url>`, ...pages].join('\n')}
</urlset>
`;
}
