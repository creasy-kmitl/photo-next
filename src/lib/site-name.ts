export const siteName = 'Creasy Photo';

/** The title of a page, for the tab and for search engines. Leaves out empty parts. */
export const pageTitle = (...parts: (string | null | undefined)[]) =>
	[...parts, siteName].filter(Boolean).join(' · ');
