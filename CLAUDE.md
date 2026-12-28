# CreasyPhoto@NEXT

Setup, commands and known limits are in `README.md`.

What the site should do, such as who may do what, how uploads work and how to add a storage provider, is in the [design doc](https://claude.ai/artifact/A8Mn16rjgBxVmjy3fPHNDp) (private, in Thai). It marks what is still a proposal. Read the part you are about to build. Where the doc and this file differ, follow this file.

## Working on a change

- Build only what was asked. Do not start another feature until the owner says so.
- Ship every finished change without asking again: open a pull request, review the code, wait for CI and Security to pass, merge, then deploy to production. Stop and ask first when the review finds that data could be lost or exposed.
- A merge into `main` puts the change on staging by itself. Production is deployed by running the CI workflow by hand on `main`. A change that alters nothing on the site, such as one to this file, needs no production deploy of its own. Never deploy from this computer.
- For a new page or a new look, make 2 or 3 clearly different versions to compare before building one.
- Show work by leaving `bun run dev` running with the samples and sending the localhost link. Send screenshots only when asked.
- What the owner looks at is always on port 5173, with the newest version. When you need your own server, start it with `DEV_PORT=5181 bun run dev` or another free port, and stop it when you are done. Do not change the port in the code. Google login works only on 5173.
- Write to the owner in short, everyday Thai. Decide small things that are easy to change yourself, and say what you chose. Ask only when the answer changes what people see or can do.
- Before merging, `bun run check`, `bun run lint` and `bun run test` pass, and so do the CI and Security workflows on the pull request.
- Before saying that a page is done, try it in Safari on the Mac and in the iPhone simulator, not only in Chromium. Say what you could not try.
- A computer of our own is too fast to show what is slow. After deploying something that loads photos or lists, try its speed on production, in an album with many photos.
- Leave the older `it3k` project alone: do not change it, copy from it or use it as a reference.

## Real data

- Keep no real data on staging, such as real people's accounts or photos. Delete test data, wherever it is, once you are done with it.
- Never delete, move or change the originals in Creasy File that the old site still uses, in a migration, a script or by hand. The site must not do it either: when someone deletes such a photo here, only our own record of it goes. People can delete their own photos on the site as usual.
- Before any work of ours that deletes or moves real data, make a backup and check that it can be read. Backups hold real people's data, so they never go into git.

## Words

Use the same words on the page, in code and in the database:

| Word       | Meaning                                                                       |
| ---------- | ----------------------------------------------------------------------------- |
| `album`    | One event's photos. Never "project".                                          |
| `section`  | A group of photos inside one album                                            |
| `favorite` | A photo that one person has marked with a heart. Only that person sees which. |
| `category` | The kind of event. An album has at most one.                                  |
| `tag`      | A label on an album, which can have many                                      |
| `hide`     | Only staff and above can see the album. For everyone else it does not exist.  |
| `unlist`   | Anyone with the link can see the album, but it is not in lists or search      |
| `publish`  | Everyone can see the album, and it is in lists and search                     |

## Page design

- Keep pages simple, with the albums and photos first. The home page has no hero, no visible heading above the albums and no decoration.
- Use the shadcn-svelte component for every control that has one, never the browser's own. Add a missing one with its CLI, then read the diff, because the CLI can change package versions.
- Give form controls their invalid state: `data-invalid` on the field, `aria-invalid` on the control and a `Field.Error` that says what to do. Do not use the browser's own message. The checkbox in `src/routes/login/+page.svelte` is the example.
- When one rounded box sits inside another, the inner radius is the outer radius less the gap, and the gap is the same on each side. The logo in `album-card.svelte` is the example.
- Corners come from the shared sizes in `layout.css`, never from a number of their own. Photos and the buttons right above them use `rounded-album`. Capsules are fine where they suit, but a button with a picture in it looks better as a rounded rectangle.
- Things in a row have the same size and their edges line up, however long their text is.
- Nothing moves or changes size when someone picks another option or mode. A button that shows the chosen option of its menu has the same width for every option: `steady-label.svelte`.
- Everything that people wait for shows that it is loading. A button that starts something shows a spinner in place of its icon, keeps its width and cannot be pressed again until it is done.
- Album cards are in one column on phones.
- The bar at the top leaves on the way down the page and comes back on the way up. On the home page the search box and the categories come with it. On an album page the sections stay, and take its place while it is away. Its rows are 36px high with 12px around them, but the row of sections is 44px high. It never moves the page below it, and it stays put for people who ask for less motion. State is in `top-bar.svelte.ts`.
- Test anything that sticks to the screen in two ways: while a person scrolls, and when a press on a button makes the page scroll by itself.
- A mode such as choosing photos always says that it is on and how many are chosen, and shows only the buttons that work in it. While people choose photos, the button that stops it takes the place of the sections, and the download button is at the right.
- On a computer, photos are chosen like files: Ctrl or Command with A or a click, Shift with a click or an arrow key, and Space. Pressing ? lists the keys, in `shortcuts-dialog.svelte`. Add new ones there. They stay out of the way of text fields and anything that is open on top.
- Try long text and missing data. Cut long names with `truncate`, and leave out a part that has nothing to show, with its label.
- On phones, use what the device offers first, such as its share menu. Whatever shows on hover must also be within reach on a touch screen.
- Long lists have numbered pages, with `pagination.svelte`. Do not use "show more" or endless scrolling. The one exception is the photos inside an album, which keep loading as people scroll.
- Before adding a button, check that nothing on the page already does the same. The 404 page has no "back to home", because the logo in the header leads there. The one exception is the login button on an album's favorites, for people who are not logged in.
- Keep text short. Leave out explanations that people can do without.

## Characters

The site tells its story with cute low-poly characters. The first four are the big-bike rider, the event photographer, the network keeper and the web coder.

- These four stand for real people. Never write those people's names in art, text, alt text, file names, code or commits. Use the roles above.
- Use them where a page would otherwise be empty or waiting, such as an error, a search with no results or loading, and on the login page. Do not squeeze them in among albums or photos.
- Use as many as suit the page, doing something that tells what is happening there. Vary them between pages.
- You do not have to reuse the pictures we have. Draw new poses, actions and characters when they fit the story.
- They may move, to make the site feel alive: for example, the web coder typing while a page loads. Keep them still for people who ask their device for less motion.
- Every dialog has a moving picture at the top, `DialogPicture`, that shows what the dialog is about. Draw a scene for a new dialog, and use `low` when it has a form or a list. The photo viewer, the slideshow and side panels are not dialogs in this sense.
- Draw them in `scripts/art/` and run `scripts/draw-characters.mjs`. Do not edit the SVG files by hand.

## Icons in buttons

Use `@lucide/svelte` icons in the shadcn `Button`:

- A text button that does something or goes somewhere has one icon before its text: `<HouseIcon data-icon="inline-start" />`.
- No icon on choices in a row, such as categories and page numbers, or on links in text and in the footer. The sections of an album have a small picture and the number of photos instead.
- Only a control everyone knows may be an icon alone: close, clear, previous, next, the heart, back to top (which shows its text the first time), zooming a map, and the profile picture that opens the account menu. Give it an `aria-label`. The sort and photo layout menus and the actions on a photo in full screen also hide their text on phones, but keep it for screen readers.
- A button that opens a menu has an icon or flag before its text. It may also end with `ChevronDownIcon`.
- Each option in the sort, year, photo layout and slideshow settings menus has an icon, so that they look alike.
- A button for another company's account has that company's own logo: the current one, from the company itself, in its real colours.
- The names of the fields in the album details have a small grey icon before them. So the date field has none inside it.
- The same action has the same icon everywhere. Look here first, and add new ones:

| Action          | Icon                              |
| --------------- | --------------------------------- |
| Back to home    | `house`                           |
| Try again       | `rotate-cw`                       |
| Back to top     | `arrow-up`                        |
| Show albums     | `images`                          |
| Search          | `search`                          |
| Log in, log out | `log-in`, `log-out`               |
| My account      | `user-round`                      |
| Add, delete     | `plus`, `trash`                   |
| Edit            | `pencil`                          |
| Save, cancel    | `check`, `x`                      |
| Undo changes    | `undo-2`                          |
| Upload a photo  | `image-up`                        |
| Passkey         | `key-round`                       |
| Copy            | `copy`                            |
| Open in browser | `external-link`                   |
| Sort            | `arrow-up-down`                   |
| Choose a year   | `calendar-days`                   |
| Download        | `download`                        |
| Details         | `info`                            |
| Share           | `share-2`                         |
| Slideshow       | `play`, `pause`                   |
| Settings        | `settings-2`                      |
| Time per photo  | `timer`                           |
| Show the badge  | `panel-bottom`                    |
| Favorite        | `heart`                           |
| Remove favorite | `heart-off`                       |
| Full screen     | `maximize`                        |
| Choose photos   | `list-checks`                     |
| Photo layout    | `layout-grid`, `layout-dashboard` |
| Open a map      | `map-pin`                         |
| Zoom a map      | `plus`, `minus`                   |
| Studio          | `images`                          |
| Who can see it  | `eye-off`, `link`, `globe`        |
| View a page     | `eye`                             |
| Arrange photos  | `layers`                          |
| Shuffle         | `shuffle`                         |
| Move up, down   | `arrow-up`, `arrow-down`          |
| Add English     | `languages`                       |
| Suspend         | `ban`                             |
| Link, unlink    | `link`, `unlink`                  |
| Send an appeal  | `send`                            |
| Members         | `users`                           |
| Appeals         | `message-square`                  |
| Labels          | `tag`                             |
| History         | `history`                         |
| Devices         | `monitor`, `smartphone`           |
| Back to a list  | `arrow-left`                      |
| Photo storage   | `hard-drive`                      |
| Name            | `type`                            |
| Date of event   | `calendar-days`                   |
| Category        | `shapes`                          |
| Description     | `text-align-start`                |
| Cover, logo     | `image`, `stamp`                  |

`src/error.html` cannot load icons, so it holds copies of their SVG.

## Buttons side by side

Two or more action buttons next to each other have the same width: put them in `<div class="grid auto-cols-fr grid-flow-col gap-3">`. This does not apply to choices in a row, such as categories.

## Languages

- Every text on the site is in both `messages/th.json` and `messages/en.json`. Only `src/error.html` holds its own.
- A name or description that people type has an optional English column next to it, such as `name` and `nameEn`. Show it with `localized()`, which falls back to the first text, and search both.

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

## Links and search engines

- The site is called "Creasy Photo" everywhere that visitors can see. NEXT is only our own name for the project: never show it on a page, in a title, on a link's card or in an email.
- A page that anyone can open has `PageHead`, with a description. Other pages set their title with `pageTitle()`.
- Only `publish` albums are for search engines: in the sitemap, and without `noindex`. An `unlist` album has a card for its link. For a `hide` album there is no card and there are no tags, also when staff ask.

## Privacy

- Someone who turned their credit off is named nowhere: not on pages, on hover, in the slideshow or in the API.
- A `hide` album never has a QR code.
- When visitors' browsers get anything from another company's service, add it to the list in `README.md` in the same pull request.
- A pull request that adds an outside service, or stores something new about people, also updates the privacy policy at `/privacy` and its date.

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
