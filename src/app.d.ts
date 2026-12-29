import type { ExecutionContext, IncomingRequestCfProperties } from '@cloudflare/workers-types';
import type { WebsiteEnv } from '../alchemy.run.ts';
import type { AuthUser } from './lib/server/auth';

declare global {
	namespace App {
		interface Platform {
			env: WebsiteEnv;
			ctx: Pick<ExecutionContext, 'waitUntil'>;
			/** Not there on this computer. */
			cf?: Pick<IncomingRequestCfProperties, 'clientAcceptEncoding'>;
		}
		interface PageState {
			/** The photo open in full screen on an album page. Null after closing one from a link. */
			photo?: { index: number } | null;
			/** Shows what a search by face found, in place of the photos of a section. */
			faces?: import('#lib/found-faces.svelte.js').Whom;
			/** The slideshow of an album page is open. */
			slideshow?: boolean;
		}
		interface Locals {
			/** Read from D1 on every request, so role and suspension are always current. */
			user: AuthUser | null;
		}
	}
}

export {};
