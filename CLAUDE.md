# CreasyPhoto@NEXT

Setup, commands and known limits are in `README.md`.

## Icons in buttons

Use `@lucide/svelte` icons in the shadcn `Button`:

- A text button that does something or goes somewhere has one icon before its text: `<HouseIcon data-icon="inline-start" />`.
- No icon on choices in a row, such as categories and page numbers, or on links in text and in the footer.
- Only a control everyone knows may be an icon alone: close, clear, previous and next. Give it an `aria-label`. The sort menu also hides its text on phones, but keeps it for screen readers.
- A button that opens a menu has an icon or flag before its text. It may also end with `ChevronDownIcon`.
- A button for another company's account has that company's own logo.
- The same action has the same icon everywhere. Look here first, and add new ones:

| Action          | Icon                |
| --------------- | ------------------- |
| Back to home    | `house`             |
| Try again       | `rotate-cw`         |
| Show albums     | `images`            |
| Search          | `search`            |
| Log in, log out | `log-in`, `log-out` |
| My account      | `user-round`        |
| Add, delete     | `plus`, `trash`     |
| Passkey         | `key-round`         |
| Copy            | `copy`              |
| Open in browser | `external-link`     |
| Sort            | `arrow-up-down`     |

`src/error.html` cannot load icons, so it holds copies of their SVG.

## Buttons side by side

Two or more action buttons next to each other have the same width: put them in `<div class="grid auto-cols-fr grid-flow-col gap-3">`. This does not apply to choices in a row, such as categories.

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
