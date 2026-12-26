/** Width and height of a JPEG, from its header. Undefined when it is not one. */
export function jpegSize(file: Uint8Array) {
	const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
	if (file.length < 4 || view.getUint16(0) !== 0xffd8) return;
	// The header is a list of parts: ff, the kind, then the length without those two bytes.
	for (let at = 2; at + 9 <= file.length && file[at] === 0xff; at += 2 + view.getUint16(at + 2)) {
		const kind = file[at + 1];
		const holdsSize = kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind);
		if (holdsSize) return { width: view.getUint16(at + 7), height: view.getUint16(at + 5) };
	}
}
