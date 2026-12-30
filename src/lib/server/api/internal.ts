import { Elysia, t } from 'elysia';
import { getEnv } from '../env';
import { checkHealth } from '../health';
import { internalAlbums } from './internal-albums';
import { internalFaces } from './internal-faces';
import { internalHelpers } from './internal-helpers';
import { internalLabels } from './internal-labels';
import { internalPeople } from './internal-people';
import { internalProfile } from './internal-profile';
import { internalRequests } from './internal-requests';
import { problem } from './problem';

/** Only our own web app calls these, so they have no versions. */
export const internal = new Elysia({ prefix: '/internal' })
	.get(
		'/health',
		{
			detail: {
				summary: 'Check that the service works',
				description:
					'Reads the database and the file storage. Fails if either one cannot be reached.',
				tags: ['System']
			},
			response: {
				200: t.Object(
					{
						status: t.Literal('ok', { description: 'Always `ok`. A problem answers 500 instead.' }),
						database: t.Literal('ok', { description: 'The database answered' }),
						storage: t.Literal('ok', { description: 'The file storage answered' })
					},
					{ description: 'The database and the file storage both answered' }
				),
				500: problem('The database or the file storage cannot be reached')
			}
		},
		() => checkHealth(getEnv())
	)
	.use(internalAlbums)
	.use(internalFaces)
	.use(internalHelpers)
	.use(internalProfile)
	.use(internalPeople)
	.use(internalRequests)
	.use(internalLabels);
