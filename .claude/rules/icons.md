---
paths:
  - '**/src/**/*.svelte'
  - '**/src/*.html'
---

# Icons in buttons

Use `@lucide/svelte` icons in the shadcn `Button`:

- A text button that does something or goes somewhere has one icon before its text: `<HouseIcon data-icon="inline-start" />`.
- No icon on choices in a row, such as categories and page numbers, or on links in text and in the footer. The sections of an album have a small picture and the number of photos instead.
- Only a control everyone knows may be an icon alone: close, clear, previous, next, the heart, back to top (which shows its text the first time), zooming a map, the arrows of the row of sections, the profile picture that opens the account menu, and `ellipsis` for the menu that holds an album's sort, photo layout and choosing photos on phones. Give it an `aria-label`. The actions on a photo in full screen and the favorites of an album also hide their text on phones, but keep it for screen readers.
- A button that opens a menu has an icon or flag before its text. It may also end with `ChevronDownIcon`.
- Each option in the sort, year, photo layout and slideshow settings menus has an icon, so that they look alike.
- A button for another company's account has that company's own logo: the current one, from the company itself, in its real colours.
- The names of the fields in the album details have a small grey icon before them. So the date field has none inside it.
- A button that starts something is disabled until it is done. A spinner takes the place of its icon, so that its width stays: `button-icon.svelte`. After a form that leaves the page, make it work again on `pageshow`, for people who come back, and after 10 seconds, for people who stopped the next page from loading.
- The same action has the same icon everywhere. Look here first, and add new ones:

| Action          | Icon                              |
| --------------- | --------------------------------- |
| Back to home    | `house`                           |
| Try again       | `rotate-cw`                       |
| Back to top     | `arrow-up`                        |
| Show albums     | `images`                          |
| Search          | `search`                          |
| Search by face  | `scan-face`                       |
| Camera          | `camera`                          |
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
| Stop the motion | `play`, `pause`                   |
| Skip            | `skip-forward`                    |
| Settings        | `settings-2`                      |
| Time per photo  | `timer`                           |
| Show the badge  | `panel-bottom`                    |
| Favorite        | `heart`                           |
| Remove favorite | `heart-off`                       |
| Full screen     | `maximize`                        |
| Choose photos   | `list-checks`                     |
| Photo layout    | `layout-grid`, `layout-dashboard` |
| More options    | `ellipsis`                        |
| Scroll sideways | `chevron-left`, `chevron-right`   |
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
| Send a form     | `send`                            |
| Members         | `users`                           |
| Appeals         | `message-square`                  |
| Ask for albums  | `inbox`                           |
| Invite someone  | `user-plus`                       |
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
