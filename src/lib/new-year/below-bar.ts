/** How far down the screen the bar of the new year reaches now. What covers the page starts below it. */
export const belowBar = () =>
	Math.max(0, document.querySelector('[data-new-year-bar]')?.getBoundingClientRect().bottom ?? 0);
