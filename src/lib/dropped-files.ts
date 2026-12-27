/** Files that computers put into folders by themselves. Nobody means to send them. */
const junk = /^(\.|Thumbs\.db$|desktop\.ini$)/i;

async function filesIn(entry: FileSystemEntry): Promise<File[]> {
	if (junk.test(entry.name)) return [];
	if (entry.isFile)
		return new Promise((done) =>
			// A file that went away in the meantime is left out.
			(entry as FileSystemFileEntry).file(
				(file) => done([file]),
				() => done([])
			)
		);
	const reader = (entry as FileSystemDirectoryEntry).createReader();
	const files: File[] = [];
	for (;;) {
		// Gives at most a hundred at a time, and none at the end.
		const some = await new Promise<FileSystemEntry[]>((done) =>
			reader.readEntries(done, () => done([]))
		);
		if (!some.length) break;
		for (const inside of some) files.push(...(await filesIn(inside)));
	}
	return files;
}

/** The files that were dropped, with those in dropped folders, by name. Call it while the drop event runs. */
export async function droppedFiles({ items, files }: DataTransfer) {
	// Both lists are empty as soon as the event is over.
	const plain = [...files];
	const entries = [...items].flatMap((item) => item.webkitGetAsEntry() ?? []);
	if (!entries.length) return plain;
	const found = (await Promise.all(entries.map(filesIn))).flat();
	return found.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}
