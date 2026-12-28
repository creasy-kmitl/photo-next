/** The ways in which Workers can compress an answer, the smallest result first. */
const encodings = ['br', 'gzip'] as const;

/** How to compress a page for a browser that takes these ways, or null to send it as it is. */
export function encodingFor(accepted: string | null | undefined) {
	const takes = new Map(
		(accepted ?? '').split(',').map((part) => {
			const [name, ...settings] = part.split(';').map((text) => text.trim().toLowerCase());
			const weight = settings.find((text) => text.startsWith('q='))?.slice(2);
			return [name, weight === undefined || Number(weight) > 0];
		})
	);
	return encodings.find((encoding) => takes.get(encoding)) ?? null;
}
