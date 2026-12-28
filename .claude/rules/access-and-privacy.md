---
paths:
  - '**/src/**/*.svelte'
  - '**/src/**/*.ts'
---

# Access and privacy

## Login and access

- Someone who is not logged in still sees the buttons that need it. Pressing one opens a dialog that says so, with a picture and a login button, and a page that needs it can be an empty page like that. Do not send people straight to the login page.
- The account page has a menu of sections at the side, which is a page of its own on phones. A new section goes in `account/sections.ts`, and only once it works. Each thing in a section is a row (`account-row.svelte`) that shows what it is now, and is changed and saved on its own.
- A suspended person can log in, but every page sends them to `/account`, which then shows only the reason and the appeal. The API refuses them by itself.
- Admins manage people and labels in the studio, in `src/routes/studio/(admin)/`. For everyone else those pages do not exist. Whom someone may change is decided in one place, `canManage()` and `rolesBelow()` in `access.ts`: only people with a lower role, and never themselves.
- Deleting an account keeps an empty row in `user`, so that photos, albums and the history stay. Show it as a deleted account, never with a name.
- What people chose in their profile stays when they log in again. Names, usernames and pictures change only through `/api/internal/profile`.
- Login itself is its own page, not a dialog. Link to it with `loginPath(page.url)`, so that people come back to where they were. A page about the account itself, which has nothing to show without one, calls `requireUser(event)`.
- Pass every return address through `safeReturnTo()`, so that it cannot lead to another website.
- Nobody logs in, by any method, before ticking that they have read the privacy policy and the terms.
- Inside another app's browser, such as Facebook's, the login page offers to open the real browser instead.
- An account whose email is not verified can never become super admin, whichever way the role is given.
- To anyone below staff, a `hide` album gives exactly the same answer as one that does not exist, on pages and in the API. Lists and search show only `publish` albums.

## Privacy

- Someone who turned their credit off is named nowhere: not on pages, on hover, in the slideshow or in the API.
- A `hide` album never has a QR code.
- When visitors' browsers get anything from another company's service, add it to the list of outside services in `docs/development.md` in the same pull request.
- A pull request that adds an outside service, or stores something new about people, also updates the privacy policy at `/privacy` and its date.
