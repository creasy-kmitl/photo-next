---
paths:
  - '**/src/lib/server/api/**'
  - '**/src/routes/api/**'
  - '**/vite.config.ts'
---

# API

## API routes

Routes live in `src/lib/server/api/`. Do this for every new or changed route:

- Put it in a version, such as `/api/v1`, if other apps may call it later, or in `/api/internal` if only our own web app uses it. `/api/auth` belongs to Better Auth.
- For a route in a version, choose its scope from the list in the design doc and name it in the pull request. Tokens and scopes are not built yet.
- Give it `detail` with a `summary`, a `description` and `tags`. Write them in English, for a developer who has never seen this code.
- Give it a schema for `params`, `query` and `body` when it has them, and a `response` schema for every status it can return. Use `problem()` for error statuses.
- Put a `description` on every response and every field.
- Look at it on `/api/openapi` while `bun run dev` is running.

`docs.test.ts` fails when a route breaks these rules. It cannot see a route that reads `query` without a schema, so check that yourself. Fix the route, not the test, and do not hide a route to pass it.

## API versions

The version is in the address, such as `/api/v1/albums`, and each one has its folder, such as `src/lib/server/api/v1/`. `/api/internal` has none, because only our own web app uses it.

- Until another app uses `/api/v1`, it may still change, together with our web app. After that, only add to a version: new routes, new optional parameters and new fields in an answer.
- Anything that can break an app needs a new version: taking away or renaming a route, parameter or field, changing what one means or its type, asking for something that was optional, or changing the `code` of an error.
- Add a version only when a change needs one, and ask the owner first. To add `v2`, make `v2/index.ts` like `v1/index.ts`, with every route, so that an app uses one version for everything. `.use()` the files of `v1` that stay the same and write new ones for the rest. Then add it to `versions` and to `app` in `index.ts`. The docs page shows it by itself.
- Keep queries and rules outside the version folders, in `src/lib/server/`, so that all versions share them. When their result changes for a new version, the routes of the old one turn it back into what they promised.
- Mark the routes of a version that will go away with `deprecated: true` in `detail`. Only the owner decides when to remove one.

## Before opening `/api/v1` to other sites

SvelteKit rejects form-type `POST`, `PUT`, `PATCH` and `DELETE` requests from other origins in production. Keep that on. Before adding anything to `csrf.trustedOrigins`, give `/api/v1` its own check that a request signed in by cookie comes from our site.

In the same change, add a test that fails when something an app relies on is taken out of `/api/v1`.
