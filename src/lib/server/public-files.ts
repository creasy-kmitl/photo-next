// Files that anyone may open, at an address that never changes. The rest of R2 stays private.

/** Everything under it is public. */
const folder = 'public/';

export const publicKey = (path: string) => folder + path;
export const publicUrl = (path: string) => `/files/${path}`;

export async function openPublicFile(bucket: App.Platform['env']['FILES'], path: string) {
	const found = await bucket.get(publicKey(path));
	if (!found) return;
	return new Response(found.body, {
		headers: {
			'content-type': found.httpMetadata?.contentType ?? 'application/octet-stream',
			'content-length': String(found.size),
			etag: found.httpEtag,
			// A new file always has a new address. `private`: only browsers keep a copy. The worker's own
			// cache would go on serving a file after it is deleted.
			'cache-control': 'private, max-age=31536000, immutable',
			// Uploaded by people, so a browser must never take one for a page.
			'x-content-type-options': 'nosniff',
			'content-security-policy': "default-src 'none'; sandbox"
		}
	});
}
