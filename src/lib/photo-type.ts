const MB = 1024 ** 2;
/** The most megabytes a photo of each type may have. The server checks the same. */
export const largest = { 'image/jpeg': 50, 'image/png': 50, 'image/webp': 50, 'image/heic': 20 };
export type PhotoType = keyof typeof largest;

/** The files that people can choose from. The iPhone keeps its HEIC photos when they are named here. */
export const photoFiles = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif';

const heic = ['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'mif1', 'msf1'];

/** The type of a photo by its first bytes, because names and what computers say about files can be wrong. */
export function photoType(start: Uint8Array): PhotoType | undefined {
	const text = (from: number, to: number) => String.fromCharCode(...start.subarray(from, to));
	if (start[0] === 0xff && start[1] === 0xd8 && start[2] === 0xff) return 'image/jpeg';
	if (text(0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png';
	if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'image/webp';
	if (text(4, 8) === 'ftyp' && heic.includes(text(8, 12))) return 'image/heic';
}

export const isTooLarge = (type: PhotoType, size: number) => size > largest[type] * MB;
