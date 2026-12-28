---
paths:
  - '**/src/**/*.svelte'
  - '**/src/lib/assets/**'
  - '**/scripts/art/**'
  - '**/scripts/draw-*.mjs'
---

# Characters

The site tells its story with cute low-poly characters. The first four are the big-bike rider, the event photographer, the network keeper and the web coder.

- Use them where a page would otherwise be empty or waiting, such as an error, a search with no results or loading, and on the login page. Do not squeeze them in among albums or photos.
- Use as many as suit the page, doing something that tells what is happening there. Vary them between pages.
- You do not have to reuse the pictures we have. Draw new poses, actions and characters when they fit the story.
- They may move, to make the site feel alive: for example, the web coder typing while a page loads. Keep them still for people who ask their device for less motion.
- Every dialog has a moving picture at the top, `DialogPicture`, that shows what the dialog is about. Draw a scene for a new dialog, and use `low` when it has a form or a list. The photo viewer, the slideshow and side panels are not dialogs in this sense.
- Draw them in `scripts/art/` and run `scripts/draw-characters.mjs`. Do not edit the SVG files by hand.
