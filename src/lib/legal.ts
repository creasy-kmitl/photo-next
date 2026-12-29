/** Where people write to about their photos, their data, the privacy policy and the terms. */
export const contactEmail = 'me@suwizx.dev';

/** A part of the privacy policy or the terms. */
export type LegalSection = {
	/** For links to it. */
	id?: string;
	title: string;
	text?: string[];
	/** A list below the text. `name` is what the point is about, such as a service. */
	points?: (string | { name: string; text: string })[];
};
