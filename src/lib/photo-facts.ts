import type { ExpandedTags } from 'exifreader';
import type { Exif } from './exif';

type Tags = NonNullable<ExpandedTags['exif']>;
export type PhotoFacts = {
	/** ISO 8601. Missing when the file does not say, or says something impossible. */
	takenAt?: string;
	exif: Exif;
	/** As stored in the file, so before it is turned. */
	width?: number;
	height?: number;
};

const words = (value: unknown) => {
	const text = Array.isArray(value) ? (value as unknown[])[0] : value;
	// Some cameras fill the field up with zero bytes.

	return typeof text === 'string' ? text.replace(/\0/g, '').trim().slice(0, 200) : '';
};
const amount = (value: unknown) => {
	const [top, bottom] = Array.isArray(value) ? (value as unknown[]) : [value];
	const number = Number(top) / Number(bottom ?? 1);
	return Number.isFinite(number) && number > 0 && number < 10_000_000 ? number : undefined;
};

/** The model, with the maker before it unless the camera already put it there. */
export function cameraName(make: string, model: string) {
	const [maker = ''] = make.split(' ');
	return model.toLowerCase().startsWith(maker.toLowerCase()) ? model : `${maker} ${model}`.trim();
}

/**
 * The moment a camera wrote down, such as `2026:08:20 19:30:00`. Most cameras leave out the time zone.
 * Then it is the one of this computer, because people upload where they took the photos.
 */
export function momentTaken(date: string, offset = '', fraction = '', now = Date.now()) {
	const [, year, month, day, time] =
		/^(\d{4})[:-](\d\d)[:-](\d\d)[ T](\d\d:\d\d:\d\d)/.exec(date) ?? [];
	if (!time) return;
	const thousandths = /^\d+$/.test(fraction) ? `.${fraction.slice(0, 3).padEnd(3, '0')}` : '';
	const zone = /^[+-]\d\d:\d\d$/.test(offset) ? offset : '';
	const moment = new Date(`${year}-${month}-${day}T${time}${thousandths}${zone}`);
	const at = moment.getTime();
	// A camera whose clock was never set starts long ago, and a day covers a wrong time zone.
	const possible = at > Date.UTC(1990) && at < now + 24 * 60 * 60 * 1000;
	return possible ? moment.toISOString() : undefined;
}

/** What the camera wrote in the file. Empty when there is nothing, or nothing that can be read. */
export async function photoFacts(file: ArrayBuffer): Promise<PhotoFacts> {
	const { load } = await import('exifreader');
	let found: ExpandedTags;
	try {
		found = load(file, {
			expanded: true,
			includeTags: { file: true, png: true, riff: true, exif: true, gps: true },
			excludeTags: { exif: ['MakerNote'] }
		});
	} catch {
		return { exif: {} };
	}
	const tags: Partial<Tags> = found.exif ?? {};
	const values: Exif = {
		camera: cameraName(words(tags.Make?.value), words(tags.Model?.value)) || undefined,
		lens: words(tags.LensModel?.value) || undefined,
		focalLength: amount(tags.FocalLength?.value),
		aperture: amount(tags.FNumber?.value),
		exposure: amount(tags.ExposureTime?.value),
		iso: amount(tags.ISOSpeedRatings?.value)
	};
	const { Latitude: latitude, Longitude: longitude } = found.gps ?? {};
	// Cameras without a signal write zeros.
	const placed =
		Math.abs(latitude ?? NaN) <= 90 && Math.abs(longitude ?? NaN) <= 180 && (latitude || longitude);
	if (placed) Object.assign(values, { latitude, longitude });
	return {
		takenAt: momentTaken(
			words(tags.DateTimeOriginal?.value) || words(tags.DateTimeDigitized?.value),
			words(tags.OffsetTimeOriginal?.value) || words(tags.OffsetTime?.value),
			words(tags.SubSecTimeOriginal?.value)
		),
		exif: Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)),
		width: found.file?.['Image Width']?.value,
		height: found.file?.['Image Height']?.value
	};
}
