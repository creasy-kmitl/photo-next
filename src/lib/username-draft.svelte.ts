import { usernameProblem } from './username';

/** A username while someone types it: what is wrong with it, and whether it is still free. */
export class UsernameDraft {
	#current: () => string;
	#isFree: (username: string) => Promise<boolean>;
	#value = $state('');
	#timer: ReturnType<typeof setTimeout> | undefined;
	/** What the server said, for the username it was about. */
	#answer = $state.raw<{ username: string; free: boolean }>();

	/** `current`: the username they have now, or '' for none. `isFree`: asks the server. */
	constructor(current: () => string, isFree: (username: string) => Promise<boolean>) {
		this.#current = current;
		this.#isFree = isFree;
		this.#value = current();
	}

	get value() {
		return this.#value;
	}
	set value(typed: string) {
		this.#value = typed.trim().toLowerCase();
		clearTimeout(this.#timer);
		if (!this.checking) return;
		this.#timer = setTimeout(() => void this.#ask(this.#value), 350);
	}

	async #ask(username: string) {
		// When the check fails, saving still asks the server.
		const free = await this.#isFree(username).catch(() => true);
		if (this.#value === username) this.#answer = { username, free };
	}

	#known = $derived.by(() => (this.#answer?.username === this.#value ? this.#answer : undefined));

	readonly changed = $derived.by(() => this.#value !== this.#current());
	readonly problem = $derived.by(() =>
		this.changed
			? (usernameProblem(this.#value) ?? (this.#known?.free === false ? 'taken' : undefined))
			: undefined
	);
	readonly checking = $derived.by(() => this.changed && !this.problem && !this.#known);
	readonly free = $derived.by(() => this.changed && this.#known?.free === true);

	/** Someone else got it between the check and saving. */
	markTaken() {
		this.#answer = { username: this.#value, free: false };
	}
}
