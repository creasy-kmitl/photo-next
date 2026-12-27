import type { Exif } from './exif';

/** The settings a photo was taken with, such as `35 mm` and `f/2.8`. Leaves out what is not known. */
export function cameraSettings({ focalLength, aperture, exposure, iso }: Exif, locale: string) {
	const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
	return [
		focalLength && `${number.format(focalLength)} mm`,
		aperture && `f/${number.format(aperture)}`,
		exposure &&
			(exposure < 0.4 ? `1/${Math.round(1 / exposure)} s` : `${number.format(exposure)} s`),
		iso && `ISO ${iso}`
	].filter((text) => typeof text === 'string');
}
