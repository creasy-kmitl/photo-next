/** A whole number that someone typed, also in Thai digits. Undefined if it is not one from `from` to `to`. */
export function readNumber(typed: string, from: number, to: number) {
	const digits = typed.trim().replace(/[๐-๙]/g, (digit) => String(digit.charCodeAt(0) - 0xe50));
	if (!/^\d{1,9}$/.test(digits)) return undefined;
	const number = Number(digits);
	return number >= from && number <= to ? number : undefined;
}
