import { treaty } from '@elysia/eden';
import type { Api } from './server/api';

/** Typed API client. In a `load` or action, pass the event's `fetch` and `url.origin`. */
export const createApi = (origin: string, fetcher: typeof fetch = fetch) =>
	// Or it would turn every text that looks like a date into one, also the name of an album.
	treaty<Api>(origin, { fetcher, parseDate: false }).api;
