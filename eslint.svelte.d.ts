// What ESLint takes a component from another .svelte file for. Svelte has the same declaration, but
// `svelte-check --tsgo` removes it from node_modules, so without this one lint fails after a check.
declare module '*.svelte' {
	import type { SvelteComponent } from 'svelte';
	import type { LegacyComponentType } from 'svelte/legacy';
	const Comp: LegacyComponentType;
	type Comp = SvelteComponent;
	export default Comp;
}
