import { makeZip } from 'client-zip';

export type ZipEntry = {
	name: string;
	size: number;
	/** Called when it is this file's turn, so that only one file is open at a time. */
	open: () => Promise<ReadableStream>;
};

/**
 * Puts files in one ZIP while it is being sent, so that it never has to fit in memory. Nothing is
 * compressed, because photos already are. A file that cannot be opened is left out, and `missing`
 * makes a text file that says so. If a file breaks off halfway, the whole ZIP does too.
 */
export function zip(
	entries: ZipEntry[],
	missing: (names: string[]) => { name: string; text: string }
) {
	const names = uniqueNames(entries.map(({ name }) => name));
	async function* files() {
		const lost: string[] = [];
		for (const [index, { size, open }] of entries.entries()) {
			const name = names[index];
			let input: ReadableStream;
			try {
				input = await open();
			} catch (error) {
				console.error(`Left ${name} out of a ZIP`, error);
				lost.push(name);
				continue;
			}
			yield { name, size, input };
		}
		if (lost.length === entries.length) throw new Error('None of the files could be opened');
		if (!lost.length) return;
		const { name, text } = missing(lost);
		yield { name: uniqueNames([...names, name]).at(-1)!, input: text };
	}
	return makeZip(files(), { buffersAreUTF8: true });
}

/** A name that every system can save, and that cannot lead to another folder. */
export function safeName(name: string) {
	const safe = name
		.toWellFormed()
		// oxlint-disable-next-line no-control-regex -- control characters are what it looks for
		.replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, '_')
		.replace(/[. ]+$/, '')
		.trim();
	return safe || 'photo';
}

/** Two cameras can both have an IMG_0001.jpg. The next ones become `IMG_0001 (2).jpg` and so on. */
export function uniqueNames(names: string[]) {
	const taken = new Set<string>();
	// Windows and macOS see no difference between IMG.JPG and img.jpg.
	const key = (name: string) => name.normalize('NFC').toLowerCase();
	return names.map(safeName).map((name) => {
		const [, stem, extension] = /^(.+?)(\.[^.]*)?$/su.exec(name)!;
		let unique = name;
		for (let count = 2; taken.has(key(unique)); count++) {
			unique = `${stem} (${count})${extension ?? ''}`;
		}
		taken.add(key(unique));
		return unique;
	});
}
