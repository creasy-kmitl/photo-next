import { longestSlug, slugPattern } from '#lib/slug.js';

const pattern = new RegExp(slugPattern);

/** The name in an album's address while someone types it, and whether it is still free. */
export class SlugDraft {
	readonly #current: () => string;
	readonly #isFree: (slug: string) => Promise<boolean>;
	#typed = $state<string>();
	#timer: ReturnType<typeof setTimeout> | undefined;
	/** What the server said, for the slug it was about. */
	#answer = $state.raw<{ slug: string; free: boolean }>();

	/** `current`: the slug the album has now. `isFree`: asks the server. */
	constructor(current: () => string, isFree: (slug: string) => Promise<boolean>) {
		this.#current = current;
		this.#isFree = isFree;
	}

	get value() {
		return this.#typed ?? this.#current();
	}
	set value(typed: string) {
		this.#typed = typed.trim().toLowerCase().slice(0, longestSlug);
		clearTimeout(this.#timer);
		if (this.checking) this.#timer = setTimeout(() => void this.#ask(this.value), 350);
	}
	/** Back to what the album has. */
	reset() {
		clearTimeout(this.#timer);
		this.#typed = undefined;
	}

	async #ask(slug: string) {
		// When the check fails, saving still asks the server.
		const free = await this.#isFree(slug).catch(() => true);
		if (this.value === slug) this.#answer = { slug, free };
	}

	// Not `$derived`, because those stop with the page while a last save may still be running.
	get #known() {
		return this.#answer?.slug === this.value ? this.#answer : undefined;
	}
	get changed() {
		return this.value !== this.#current();
	}
	get problem() {
		if (!this.changed) return;
		if (!this.value) return 'missing';
		if (!pattern.test(this.value)) return 'wrong';
		return this.#known?.free === false ? 'taken' : undefined;
	}
	get checking() {
		return this.changed && !this.problem && !this.#known;
	}

	/** Someone else got it between the check and saving. */
	markTaken() {
		this.#answer = { slug: this.value, free: false };
	}
}
