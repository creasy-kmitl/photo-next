# CreasyPhoto@NEXT

Setup, commands and known limits are in `docs/development.md`. `README.md` is for everyone, also people who do not write code: keep it short, in everyday Thai and without technical terms.

What the site should do, such as who may do what, how uploads work and how to add a storage provider, is in the [design doc](https://claude.ai/artifact/A8Mn16rjgBxVmjy3fPHNDp) (private, in Thai). It marks what is still a proposal. Read the part you are about to build. Where the doc differs from this file or the rule files below, follow the files.

## Rules by topic

The detailed rules are in `.claude/rules/`, one file for each topic. Before you plan, change or review something in the first column, read its file, from the same checkout as the code. Claude Code also loads a file by itself when you open code that it covers, but do not rely on that: it happens only after you open the code.

| Work on                                                                                  | Read                                  |
| ---------------------------------------------------------------------------------------- | ------------------------------------- |
| Any page, component, dialog or style                                                     | `.claude/rules/pages.md`              |
| A button, a menu or an icon                                                              | `.claude/rules/icons.md`              |
| Empty, loading and error pages, dialogs, login, and any character art                    | `.claude/rules/characters.md`         |
| Any text on the site, and names or descriptions that people type                         | `.claude/rules/languages.md`          |
| Login, accounts, roles, who can see an album, credits, or a service from another company | `.claude/rules/access-and-privacy.md` |
| A new page, page titles, link previews and search engines                                | `.claude/rules/links.md`              |
| Anything under `/api`                                                                    | `.claude/rules/api.md`                |

Put a new rule in the file of its topic. Only what every task needs goes in this file.

## Working on a change

- Build only what was asked. Do not start another feature until the owner says so.
- Ship every finished change without asking again: open a pull request, review the code, wait for CI and Security to pass, merge, then start the deploy to production and send the owner the link to its run. Stop and ask first when the review finds that data could be lost or exposed.
- A merge into `main` puts the change on staging by itself. Production is deployed by running the CI workflow by hand on `main`, and GitHub then waits until the owner approves it there. Never approve it for them, although `gh` on the owner's computer could. A change that alters nothing on the site, such as one to this file or the rule files, needs no production deploy of its own. Never deploy from this computer.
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

| Word       | Meaning                                                                                                 |
| ---------- | ------------------------------------------------------------------------------------------------------- |
| `album`    | One event's photos. Never "project".                                                                    |
| `section`  | A group of photos inside one album                                                                      |
| `favorite` | A photo that one person has marked with a heart. Only that person sees which.                           |
| `category` | The kind of event. An album has at most one.                                                            |
| `tag`      | A label on an album, which can have many                                                                |
| `owner`    | Who made an album                                                                                       |
| `helper`   | Someone who was invited to one album. Not a role.                                                       |
| `creator`  | The role that makes albums and manages only those. "ครีเอเตอร์" on the page.                              |
| `hide`     | Only staff and above, its owner and its helpers can see the album. For everyone else it does not exist. |
| `unlist`   | Anyone with the link can see the album, but it is not in lists or search                                |
| `publish`  | Everyone can see the album, and it is in lists and search                                               |

## Names

- The site is called "Creasy Photo" everywhere that visitors can see. NEXT is only our own name for the project: never show it on a page, in a title, on a link's card or in an email.
- The first four characters on the site, the big-bike rider, the event photographer, the network keeper and the web coder, stand for real people. Never write those people's names in art, text, alt text, file names, code or commits. Use these roles.
