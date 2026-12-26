/** The letter that stands for a person without a profile picture. */
export function initial(name: string) {
	const letters = name.match(/[\p{L}\p{N}]/gu) ?? [];
	// Thai writes some vowels before the consonant, and they mean nothing alone.
	return (letters.find((letter) => !'เแโใไ'.includes(letter)) ?? '').toUpperCase();
}
