import { treaty } from '@elysia/eden';
import type { Api } from './server/api';

/** Typed API client. In a `load` or action, pass the event's `fetch` and `url.origin`. */
export const createApi = (origin: string, fetcher: typeof fetch = fetch) =>
	treaty<Api>(origin, { fetcher }).api;
