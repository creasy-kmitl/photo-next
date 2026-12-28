import { describe, expect, it } from 'vitest';
import { encodingFor } from './compress';

describe('encodingFor', () => {
	it.each([
		['gzip, deflate, br, zstd', 'br'],
		['gzip, deflate', 'gzip'],
		['br;q=1.0, gzip;q=0.8', 'br'],
		['BR', 'br'],
		['br;q=0, gzip', 'gzip'],
		['gzip; q=0', null],
		['zstd', null],
		['identity', null],
		['', null],
		[null, null],
		[undefined, null]
	])('for %j is %j', (accepted, encoding) => {
		expect(encodingFor(accepted)).toBe(encoding);
	});
});
