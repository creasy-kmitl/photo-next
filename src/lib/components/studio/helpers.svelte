<script lang="ts">
	import PlusIcon from '@lucide/svelte/icons/plus';
	import UserPlusIcon from '@lucide/svelte/icons/user-plus';
	import XIcon from '@lucide/svelte/icons/x';
	import { createApi } from '#lib/api.js';
	import inviting from '#lib/assets/inviting.svg';
	import invitingStill from '#lib/assets/inviting-still.svg';
	import ButtonIcon from '#lib/components/button-icon.svelte';
	import DialogPicture from '#lib/components/dialog-picture.svelte';
	import PersonAvatar from '#lib/components/person-avatar.svelte';
	import RowSkeletons from '#lib/components/row-skeletons.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { m } from '#lib/paraglide/messages.js';

	/** Who helps with this album, and a way to invite more people. For those who may change that. */
	let { album }: { album: string } = $props();
	const id = $props.id();

	const route = $derived(createApi(location.origin).internal.albums({ album }).helpers);
	const load = () =>
		route.get().then(
			({ data }) => data,
			() => null
		);
	type People = NonNullable<Awaited<ReturnType<typeof load>>>;

	let open = $state(false);
	let people = $state.raw<People | null>();
	let typed = $state('');
	let tried = $state(false);
	/** What was typed when nobody was found. */
	let unknown = $state<string>();
	let failed = $state(false);
	/** Who is on their way out, or `new` for someone who comes. */
	let busy = $state<string>();
	const problem = $derived(
		tried && !typed.trim()
			? m.helpers_who_empty()
			: unknown !== undefined && unknown === typed.trim()
				? m.helpers_unknown()
				: undefined
	);

	async function show() {
		typed = '';
		tried = failed = false;
		unknown = undefined;
		people = undefined;
		open = true;
		people = await load();
	}
	async function add(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		failed = false;
		const who = typed.trim();
		if (!who || busy) return;
		busy = 'new';
		const { data, error } = await route
			.post({ who })
			.catch(() => ({ data: null, error: { value: undefined } }));
		busy = undefined;
		if (data) {
			people = data;
			typed = '';
			tried = false;
		} else if ((error?.value as { code?: string } | undefined)?.code === 'no-such-person')
			unknown = who;
		else failed = true;
	}
	async function remove(person: string) {
		if (busy) return;
		busy = person;
		failed = false;
		const { error } = await route({ person })
			.delete()
			.catch(() => ({ error: true }));
		busy = undefined;
		if (error) failed = true;
		else if (people)
			people = { ...people, helpers: people.helpers.filter(({ id }) => id !== person) };
	}
</script>

<Button variant="outline" class="bg-transparent" onclick={() => void show()}>
	<UserPlusIcon data-icon="inline-start" />
	{m.helpers_invite()}
</Button>

<Dialog.Root bind:open>
	<Dialog.Content
		showCloseButton={false}
		class="max-h-dvh overflow-x-hidden overflow-y-auto sm:max-w-md"
	>
		<DialogPicture picture={{ moving: inviting, still: invitingStill }} low />
		<Dialog.Header>
			<Dialog.Title>{m.helpers_title()}</Dialog.Title>
			<Dialog.Description>{m.helpers_what()}</Dialog.Description>
		</Dialog.Header>
		<form novalidate onsubmit={add}>
			<Field.Field data-invalid={Boolean(problem)}>
				<Field.Label for={id}>{m.helpers_who()}</Field.Label>
				<div class="flex gap-3">
					<!-- 16px on phones, or Safari zooms in. -->
					<Input
						{id}
						bind:value={typed}
						maxlength={254}
						autocomplete="off"
						autocapitalize="none"
						spellcheck={false}
						enterkeyhint="done"
						class="min-w-0 flex-1 text-base md:text-sm"
						aria-invalid={Boolean(problem)}
					/>
					<Button type="submit" disabled={busy !== undefined}>
						<ButtonIcon icon={PlusIcon} busy={busy === 'new'} />
						{m.helpers_add()}
					</Button>
				</div>
				{#if problem}<Field.Error>{problem}</Field.Error>{/if}
			</Field.Field>
		</form>
		<div role="alert" class="text-sm text-destructive empty:hidden">
			{failed || people === null ? m.person_failed() : ''}
		</div>
		{#if people}
			<ul aria-label={m.helpers_people()} class="flex flex-col gap-1">
				{#each [people.owner, ...people.helpers] as one, index (one.id)}
					{const name = $derived(one.name || m.person_no_name())}
					<li class="flex min-h-11 items-center gap-3">
						<PersonAvatar person={one} class="size-9" />
						<span class="min-w-0 flex-1">
							<span class="block truncate text-sm font-medium">{name}</span>
							{#if one.username}
								<span class="block truncate text-xs text-muted-foreground">@{one.username}</span>
							{/if}
						</span>
						{#if index === 0}
							<span class="text-xs text-muted-foreground">{m.helpers_owner()}</span>
						{:else}
							<Button
								variant="ghost"
								size="icon-sm"
								disabled={busy !== undefined}
								aria-label={m.helpers_remove({ name })}
								onclick={() => void remove(one.id)}
							>
								<ButtonIcon icon={XIcon} busy={busy === one.id} />
							</Button>
						{/if}
					</li>
				{/each}
			</ul>
		{:else if people === undefined}
			<RowSkeletons count={2} />
		{/if}
		<Button variant="outline" onclick={() => (open = false)}>
			<XIcon data-icon="inline-start" />
			{m.photo_close()}
		</Button>
	</Dialog.Content>
</Dialog.Root>
