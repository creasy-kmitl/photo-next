---
paths:
  - '**/src/**/*.svelte'
  - '**/src/**/*.svelte.ts'
  - '**/src/**/*.css'
  - '**/src/*.html'
---

# Pages

## Page design

- Keep pages simple, with the albums and photos first. The home page has no hero, no visible heading above the albums and no decoration.
- Use the shadcn-svelte component for every control that has one, never the browser's own. Add a missing one with its CLI, then read the diff, because the CLI can change package versions.
- Give form controls their invalid state: `data-invalid` on the field, `aria-invalid` on the control and a `Field.Error` that says what to do. Do not use the browser's own message. The checkbox in `src/routes/login/+page.svelte` is the example.
- When one rounded box sits inside another, the inner radius is the outer radius less the gap, and the gap is the same on each side. The logo in `album-card.svelte` is the example.
- Corners come from the shared sizes in `layout.css`, never from a number of their own. Photos and the buttons right above them use `rounded-album`. Capsules are fine where they suit, but a button with a picture in it looks better as a rounded rectangle.
- Things in a row have the same size and their edges line up, however long their text is.
- Nothing moves or changes size when someone picks another option or mode. A button that shows the chosen option of its menu has the same width for every option: `steady-label.svelte`.
- Everything that people wait for shows at once that the press worked. The bar at the very top (`loading-bar.svelte`) does it for pages, and the chosen option changes before its content is here. Photos on their way have empty places (`photo-skeletons.svelte`), and a long wait for a page or for albums has a character. Time these with `slow-navigation.svelte.ts`, so that a short wait shows nothing.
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

## Buttons side by side

Two or more action buttons next to each other have the same width: put them in `<div class="grid auto-cols-fr grid-flow-col gap-3">`. This does not apply to choices in a row, such as categories.
