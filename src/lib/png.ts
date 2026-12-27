/** Width and height of a PNG, from its header. Undefined when it is not one. */
export function pngSize(file: Uint8Array) {
	const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
	// The signature, and then the first part, which is always IHDR.
	if (file.length < 24 || view.getUint32(0) !== 0x89504e47 || view.getUint32(12) !== 0x49484452)
		return;
	return { width: view.getUint32(16), height: view.getUint32(20) };
}
