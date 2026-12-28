import { tick } from 'svelte';
import { isArrowKey, neighbour, type ArrowKey } from './neighbour';
import type { PhotoSelection } from './photo-selection';

type Options = {
	/** The element that holds the photos. Each has `data-photo`. */
	list: () => HTMLElement;
	/** `total` can be more than `shown`, and `more` loads the next ones. */
	photos: () => { shown: { length: number }; total: number; more: () => Promise<void> };
	/** Other photos are about to come in their place, so the keys leave these alone. */
	waiting?: () => boolean;
	/** The chosen photos, or undefined while nobody is choosing. */
	selection: () => PhotoSelection | undefined;
	/** Someone chose a photo while nobody was choosing. */
	start: () => PhotoSelection;
	stop: () => void;
	/** Shows a photo in full screen. Without it, a press always chooses. */
	open?: (place: number) => void;
	/** Shows the list of keys. */
	help: () => void;
	/** The part of the screen that shows photos. */
	view: () => { top: number; bottom: number };
};

/** Whether this is the key with that letter or sign. With Thai letters on, only its place on the keyboard tells. */
const isKey = (event: KeyboardEvent, key: string, code: string) =>
	/^[ -~]$/.test(event.key) ? event.key.toLowerCase() === key : event.code === code;

const openOnTop = '[role=dialog], [role=alertdialog], [role=menu], [role=listbox]';

/** Chooses photos the way files are chosen on a computer: with clicks, Shift, Ctrl or Command and the arrow keys. */
export class PhotoPicker {
	readonly #options: Options;
	/** The photo that was used last. A range starts here, and so do the arrow keys. */
	#last: number | undefined;

	constructor(options: Options) {
		this.#options = options;
	}

	#tiles = () => [...this.#options.list().querySelectorAll<HTMLElement>('[data-photo]')];
	#boxes = () => this.#tiles().map((tile) => tile.getBoundingClientRect());
	#selection = () => this.#options.selection() ?? this.#options.start();

	/** The place of the photo that this element belongs to. */
	placeOf(element: Element | null) {
		const tile = element?.closest<HTMLElement>('[data-photo]');
		return tile && this.#options.list().contains(tile) ? this.#tiles().indexOf(tile) : undefined;
	}

	focus(place: number) {
		const tile = this.#tiles()[place];
		// While people choose, the photo is a label and its checkbox has the focus.
		(tile?.querySelector<HTMLElement>('[role=checkbox]') ?? tile)?.focus({ preventScroll: true });
		return tile;
	}

	/** After something that lay on top has closed. */
	focusLast() {
		if (this.#last !== undefined) this.focus(this.#last);
	}

	/**
	 * The photos that a right click is about: all chosen ones when it is on one of them, or else only
	 * this photo, and the choice stays as it is. Undefined when it is not on a photo.
	 */
	aim(event: MouseEvent) {
		// Some browsers send this after a long press too.
		const { pointerType } = event as PointerEvent;
		if (pointerType === 'touch' || !matchMedia('(any-hover: hover)').matches) return;
		const place = this.placeOf(event.target as Element);
		if (place === undefined) return;
		this.#last = place;
		const selection = this.#options.selection();
		return selection?.has(place) ? selection.places : [place];
	}

	toggle(place: number) {
		this.#selection().toggle(place);
		this.#last = place;
	}

	press(place: number, event: MouseEvent) {
		const { selection, open } = this.#options;
		const one = event.metaKey || event.ctrlKey;
		// The browser has its own use for this one.
		if (event.altKey && !selection()) return;
		event.preventDefault();
		event.stopPropagation();
		if (open && !selection() && !one && !event.shiftKey) open(place);
		else {
			const chosen = this.#selection();
			if (event.shiftKey) chosen.extendTo(place, this.#last);
			else chosen.toggle(place);
			// The arrow keys go on from here. Safari does not do this by itself.
			void tick().then(() => this.focus(place));
		}
		this.#last = place;
	}

	async #move(from: number | undefined, key: ArrowKey, extend: boolean) {
		const { selection, photos, view } = this.#options;
		let next: number | undefined;
		if (from === undefined) {
			// From the last photo if it is in view, or else the first one that is.
			const { top, bottom } = view();
			const inView = this.#boxes().map((box) => box.top >= top && box.bottom <= bottom);
			next =
				this.#last !== undefined && inView[this.#last]
					? this.#last
					: Math.max(0, inView.indexOf(true));
		} else {
			next = neighbour(this.#boxes(), from, key);
			if (next === undefined && key === 'ArrowDown' && photos().shown.length < photos().total) {
				await photos().more();
				await tick();
				if (this.placeOf(document.activeElement) !== from) return;
				next = neighbour(this.#boxes(), from, key);
			}
		}
		if (next === undefined) return;
		if (extend) this.#selection().extendTo(next, from);
		else selection()?.startAt(next);
		this.#last = next;
		await tick();
		this.focus(next)?.scrollIntoView({ block: 'nearest' });
	}

	/** For the whole window. */
	onkeydown = (event: KeyboardEvent) => {
		const { selection, photos, waiting, stop, open, help } = this.#options;
		const { key, shiftKey, altKey, repeat } = event;
		const target = event.target instanceof Element ? event.target : document.body;
		if (event.isComposing || !photos().total) return;
		if (target.closest('input, textarea, [contenteditable]')) return;
		if (document.querySelector(openOnTop)) return;

		if ((event.metaKey || event.ctrlKey) && !shiftKey && !altKey && isKey(event, 'a', 'KeyA')) {
			// Not the texts of the page.
			event.preventDefault();
			if (!repeat && !waiting?.()) this.#selection().all(photos().total);
			return;
		}
		if (event.metaKey || event.ctrlKey || altKey || waiting?.()) return;

		const place = this.placeOf(target);
		if (key === 'Enter' && open && selection() && place !== undefined) {
			// A checkbox does nothing with this key.
			event.preventDefault();
			this.#last = place;
			open(place);
		} else if (event.defaultPrevented) return;
		else if (key === 'Escape' && selection()) stop();
		else if (key === ' ' && !selection() && place !== undefined) {
			// The checkbox does this by itself, once there is one.
			event.preventDefault();
			this.toggle(place);
		} else if (isArrowKey(key)) {
			// Until people have come to the photos, up and down scroll the page.
			const sideways = key === 'ArrowLeft' || key === 'ArrowRight';
			if (place === undefined && !selection() && (!sideways || target !== document.body)) return;
			event.preventDefault();
			void this.#move(place, key, shiftKey);
		} else if (shiftKey && isKey(event, '?', 'Slash')) {
			event.preventDefault();
			help();
		}
	};
}

/** Starts well before the end comes into view, so that people rarely see it. */
const ahead = '1600px';

/** Loads more when the end of the list comes close. `inside` is for a list that scrolls by itself, not with the page. */
export const nearEnd =
	(more: () => unknown, { inside = false } = {}) =>
	(end: HTMLElement) => {
		const observer = new IntersectionObserver(([{ isIntersecting }]) => isIntersecting && more(), {
			rootMargin: ahead,
			// On a list that scrolls with the page, the two would add up.
			...(inside && { scrollMargin: ahead })
		});
		observer.observe(end);
		return () => observer.disconnect();
	};
