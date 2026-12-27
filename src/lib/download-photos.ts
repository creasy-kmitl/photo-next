export const downloadAddress = (id: string) => `/api/v1/photos/${encodeURIComponent(id)}/download`;

/** Keeps the time to make a ZIP and the length of its address within what Cloudflare allows. */
export const mostPhotosInZip = 100;

/** Saves one photo as it is, or several as one ZIP. The browser shows how far it is. */
export function downloadPhotos(album: string, ids: string[]) {
	// It stays on the page, because taking it away could stop a download that has not started yet.
	const frame = document.createElement('iframe');
	frame.hidden = true;
	// Not a link, because Safari then stops loading the pictures that the page still waits for.
	frame.src =
		ids.length === 1
			? downloadAddress(ids[0])
			: `/api/v1/albums/${encodeURIComponent(album)}/download?photos=${ids.map(encodeURIComponent).join(',')}`;
	document.body.appendChild(frame);
}
