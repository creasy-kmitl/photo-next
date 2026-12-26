/** Phones and tablets show their own list of apps to share to. Elsewhere the link is copied. Returns whether it was copied. `href` starts at the root of the site. */
export async function share(title: string, href: string) {
	const url = new URL(href, location.origin).href;
	if ('share' in navigator && matchMedia('(pointer: coarse)').matches) {
		try {
			await navigator.share({ title, url });
			return false;
		} catch (error) {
			// Closed without sharing, or pressed again while the list is still open.
			const { name } = error as DOMException;
			if (name === 'AbortError' || name === 'InvalidStateError') return false;
		}
	}
	await navigator.clipboard.writeText(url);
	return true;
}
