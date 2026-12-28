---
paths:
  - '**/src/**/*.svelte'
  - '**/messages/*.json'
  - '**/src/*.html'
  - '**/src/lib/server/**/*.ts'
---

# Languages

- Every text on the site is in both `messages/th.json` and `messages/en.json`. Only `src/error.html` holds its own.
- A name or description that people type has an optional English column next to it, such as `name` and `nameEn`. Show it with `localized()`, which falls back to the first text, and search both.
