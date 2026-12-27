# CreasyPhoto@NEXT

Setup, commands and known limits are in `README.md`.

## API routes

Routes live in `src/lib/server/api/`. Do this for every new or changed route:

- Put it under `/api/v1` if other apps may call it later, or `/api/internal` if only our own web app uses it. `/api/auth` belongs to Better Auth.
- Give it `detail` with a `summary`, a `description` and `tags`. Write them in English, for a developer who has never seen this code.
- Give it a schema for `params`, `query` and `body` when it has them, and a `response` schema for every status it can return. Use `problem()` for error statuses.
- Put a `description` on every response and every field.
- Look at it on `/api/openapi` while `bun run dev` is running.

`docs.test.ts` fails when a route breaks these rules. It cannot see a route that reads `query` without a schema, so check that yourself. Fix the route, not the test, and do not hide a route to pass it.

## Before opening `/api/v1` to other sites

SvelteKit rejects form-type `POST`, `PUT`, `PATCH` and `DELETE` requests from other origins in production. Keep that on. Before adding anything to `csrf.trustedOrigins`, give `/api/v1` its own check that a request signed in by cookie comes from our site.
