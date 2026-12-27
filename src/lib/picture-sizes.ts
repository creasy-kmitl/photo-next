// The sizes of the pictures that the browser makes before it sends them, in pixels of the longer
// side. The server checks the same numbers.

/** For lists of photos. */
export const thumbSide = 800;
/** For one photo in full screen. */
export const previewSide = 2048;
/** For an album's own cover. */
export const coverSide = 1200;
export const logoSide = 512;

/** The most bytes one of them may have. They are far smaller, unless something went wrong. */
export const largestCopy = 5_000_000;
