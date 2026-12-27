import type { WebsiteEnv } from '../alchemy.run.ts';
import type { AuthUser } from './lib/server/auth';

declare global {
	namespace App {
		interface Platform {
			env: WebsiteEnv;
		}
		interface Locals {
			/** Read from D1 on every request, so role and suspension are always current. */
			user: AuthUser | null;
		}
	}
}

export {};
