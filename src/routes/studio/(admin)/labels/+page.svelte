<script lang="ts">
	import PencilIcon from '@lucide/svelte/icons/pencil';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import { invalidate } from '$app/navigation';
	import LabelDialog from '#lib/components/studio-admin/label-dialog.svelte';
	import ShortMessage from '#lib/components/studio-admin/short-message.svelte';
	import { showNumber } from '#lib/components/studio/format.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { pageTitle } from '#lib/site-name.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const kinds = [
		{ id: 'categories', name: m.labels_categories, about: m.labels_categories_about },
		{ id: 'tags', name: m.labels_tags, about: m.labels_tags_about }
	] as const;
	type Label = PageProps['data']['labels']['tags'][number];
	let editing = $state.raw<{ kind: 'categories' | 'tags'; label?: Label }>();

	let message = $state<{ say: (text: string) => void }>();
	async function done(text: string) {
		message?.say(text);
		await invalidate('studio:labels');
	}
</script>

<svelte:head>
	<title>{pageTitle(m.studio_labels())}</title>
</svelte:head>

<main class="min-h-0 min-w-0 flex-1 overflow-y-auto">
	<div class="mx-auto max-w-4xl p-4 md:p-8">
		<h1 class="pb-6 text-xl font-semibold">{m.studio_labels()}</h1>
		<div class="grid gap-x-12 gap-y-10 md:grid-cols-2">
			{#each kinds as kind (kind.id)}
				<section aria-labelledby={kind.id}>
					<div class="flex items-center justify-between gap-4 pb-4">
						<div>
							<h2 id={kind.id} class="font-semibold">{kind.name()}</h2>
							<p class="text-sm text-muted-foreground">{kind.about()}</p>
						</div>
						<Button variant="outline" size="sm" onclick={() => (editing = { kind: kind.id })}>
							<PlusIcon data-icon="inline-start" />
							{m.labels_add()}
							<span class="sr-only">{kind.name()}</span>
						</Button>
					</div>
					<ul>
						{#each data.labels[kind.id] as label (label.id)}
							<li class="flex items-center gap-4 border-t py-2.5 last:border-b">
								<div class="min-w-0 flex-1">
									<p class="truncate font-medium">{label.name}</p>
									<p class="truncate text-sm text-muted-foreground">
										{[
											label.nameEn,
											m.labels_albums({ count: label.albums, text: showNumber(label.albums) })
										]
											.filter(Boolean)
											.join(' · ')}
									</p>
								</div>
								<Button
									variant="outline"
									size="sm"
									onclick={() => (editing = { kind: kind.id, label })}
								>
									<PencilIcon data-icon="inline-start" />
									{m.edit()}
									<span class="sr-only">{label.name}</span>
								</Button>
							</li>
						{:else}
							<li class="border-y py-4 text-sm text-muted-foreground">{m.labels_none()}</li>
						{/each}
					</ul>
				</section>
			{/each}
		</div>
	</div>
</main>
{#if editing}
	<LabelDialog {...editing} ondone={done} onclose={() => (editing = undefined)} />
{/if}
<ShortMessage bind:this={message} />
