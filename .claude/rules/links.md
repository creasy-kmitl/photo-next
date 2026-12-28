---
paths:
  - '**/src/routes/**'
  - '**/src/lib/server/link-card/**'
  - '**/src/lib/components/page-head.svelte'
  - '**/scripts/draw-link-card.mjs'
---

# Links and search engines

- A page that anyone can open has `PageHead`, with a description. Other pages set their title with `pageTitle()`.
- Only `publish` albums are for search engines: in the sitemap, and without `noindex`. An `unlist` album has a card for its link. For a `hide` album there is no card and there are no tags, also when staff ask.
- A link that people may have kept goes on working. When a public address changes, lead the old one to the new one in `src/lib/server/old-links.ts`.
