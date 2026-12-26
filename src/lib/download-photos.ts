export const downloadAddress = (id: string) => `/api/v1/photos/${encodeURIComponent(id)}/download`;

/** Saves photos one after another, because a browser drops downloads that start all at once. */
export async function downloadPhotos(ids: string[], onstart: (count: number) => void) {
	for (const [index, id] of ids.entries()) {
		if (index) await new Promise((done) => setTimeout(done, 500));
		const link = document.createElement('a');
		link.href = downloadAddress(id);
		link.download = '';
		link.click();
		onstart(index + 1);
	}
}
