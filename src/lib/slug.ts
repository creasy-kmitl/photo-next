/** What a name in an address may look like: small letters, digits, and single hyphens between them. */
export const slugPattern = '^[a-z0-9]+(-[a-z0-9]+)*$';
export const longestSlug = 80;

/** A name made ready for an address. Empty when it has no English letter, such as a name in Thai. */
export function slugify(name: string) {
	const slug = name
		.normalize('NFKD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.slice(0, longestSlug)
		.replace(/^-|-$/g, '');
	return /[a-z]/.test(slug) ? slug : '';
}
