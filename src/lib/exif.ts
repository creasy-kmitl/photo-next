/** What we keep of a photo's camera data. Every field is missing when the file did not have it. */
export type Exif = {
	camera?: string;
	lens?: string;
	/** Millimetres */
	focalLength?: number;
	/** The f-number */
	aperture?: number;
	/** Seconds */
	exposure?: number;
	iso?: number;
	latitude?: number;
	longitude?: number;
};
