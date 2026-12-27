<script lang="ts">
	import PlusIcon from '@lucide/svelte/icons/plus';
	import XIcon from '@lucide/svelte/icons/x';
	import { createApi } from '#lib/api.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { m } from '#lib/paraglide/messages.js';

	type Props = {
		id: string;
		tags: string[];
		disabled: boolean;
		onchange: (tags: string[]) => void;
	};
	let { id, tags, disabled, onchange }: Props = $props();

	/** The API takes no more. */
	const most = 20;
	let typed = $state('');
	let known = $state.raw<string[]>([]);
	const tooMany = $derived(tags.length >= most);

	const has = (tag: string) => tags.some((other) => other.toLowerCase() === tag.toLowerCase());
	const others = $derived(
		known
			.filter((tag) => !has(tag) && tag.toLowerCase().includes(typed.trim().toLowerCase()))
			.slice(0, 6)
	);

	function add(tag: string) {
		if (tag && !has(tag) && !tooMany) onchange([...tags, tag]);
		typed = '';
	}
	async function suggest() {
		if (known.length) return;
		const { data } = await createApi(location.origin)
			.internal.tags.get()
			.catch(() => ({ data: null }));
		known = data?.tags.map(({ name }) => name) ?? [];
	}
</script>

{#if tags.length}
	<ul class="flex flex-wrap gap-1.5">
		{#each tags as tag (tag)}
			<li class="flex max-w-full">
				<Badge variant="secondary" class={['h-7 max-w-full', !disabled && 'pr-1']}>
					<span class="truncate">{tag}</span>
					{#if !disabled}
						<Button
							variant="ghost"
							size="icon-xs"
							class="size-5"
							aria-label={m.album_tag_remove({ tag })}
							onclick={() => onchange(tags.filter((other) => other !== tag))}
						>
							<XIcon />
						</Button>
					{/if}
				</Badge>
			</li>
		{/each}
	</ul>
{/if}
{#if !disabled}
	<Input
		{id}
		bind:value={typed}
		maxlength={40}
		placeholder={m.album_tags_type()}
		disabled={tooMany}
		autocomplete="off"
		onfocus={suggest}
		onblur={() => add(typed.trim())}
		onkeydown={(event: KeyboardEvent) => {
			if (event.key !== 'Enter' || event.isComposing) return;
			event.preventDefault();
			add(typed.trim());
		}}
	/>
	{#if tooMany}
		<Field.Description>{m.album_tags_most({ most })}</Field.Description>
	{:else if others.length}
		<div class="flex flex-wrap gap-1.5">
			{#each others as tag (tag)}
				<!-- The field must not lose the focus first, or it would add what is typed as well. -->
				<Button
					variant="outline"
					size="xs"
					class="max-w-full bg-transparent"
					onmousedown={(event: MouseEvent) => event.preventDefault()}
					onclick={() => add(tag)}
				>
					<PlusIcon data-icon="inline-start" />
					<span class="truncate">{tag}</span>
				</Button>
			{/each}
		</div>
	{/if}
{/if}
