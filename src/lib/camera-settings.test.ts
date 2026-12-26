import { expect, test } from 'vitest';
import { cameraSettings } from './camera-settings';

test('writes the settings of the camera, and leaves out what is not known', () => {
	expect(
		cameraSettings({ focalLength: 35, aperture: 2.8, exposure: 1 / 500, iso: 200 }, 'th-TH')
	).toEqual(['35 mm', 'f/2.8', '1/500 s', 'ISO 200']);
	expect(cameraSettings({ camera: 'Test', exposure: 2.5 }, 'en-GB')).toEqual(['2.5 s']);
	expect(cameraSettings({}, 'en-GB')).toEqual([]);
});
