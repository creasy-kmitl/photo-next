import { expect, test } from 'vitest';
import { usernameProblem } from './username';

test.each(['ploy', 'ploy.photo', 'a_1', '007', 'a'.repeat(30), 'administrators'])(
	'%s is fine',
	(username) => expect(usernameProblem(username)).toBeUndefined()
);

test.each([
	['Ploy', 'characters'],
	['พลอย', 'characters'],
	['ploy photo', 'characters'],
	['ploy-photo', 'characters'],
	['ab', 'short'],
	['', 'short'],
	['a'.repeat(31), 'long'],
	['.ploy', 'dots'],
	['ploy.', 'dots'],
	['ploy..photo', 'dots'],
	['admin', 'reserved'],
	['super_admin', 'reserved'],
	['cr.easy_', 'reserved']
])('%s is not: %s', (username, problem) => expect(usernameProblem(username)).toBe(problem));
