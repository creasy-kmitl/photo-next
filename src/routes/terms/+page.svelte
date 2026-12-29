<script lang="ts">
	import LegalPage from '#lib/components/legal-page.svelte';
	import { contactEmail as email } from '#lib/legal.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<LegalPage
	title={m.terms_title()}
	updated="2026-12-30"
	intro={m.terms_intro()}
	user={data.user}
	sections={[
		{
			title: m.terms_photos(),
			text: [m.terms_photos_look(), m.terms_photos_rights(), m.terms_photos_respect()]
		},
		{ title: m.terms_faces(), text: [m.terms_faces_use(), m.terms_faces_result()] },
		{ title: m.terms_account(), text: [m.terms_account_yours(), m.terms_account_suspended()] },
		{
			title: m.terms_upload(),
			points: [
				m.terms_upload_rights(),
				m.terms_upload_allow(),
				m.terms_upload_metadata(),
				m.terms_upload_delete(),
				m.terms_upload_storage()
			]
		},
		{ title: m.terms_misuse(), text: [m.terms_misuse_what()] },
		{ title: m.terms_removal(), text: [m.terms_removal_how({ email })] },
		{ title: m.terms_limits(), text: [m.terms_limits_what()] },
		{ title: m.terms_changes(), text: [m.terms_changes_what({ email })] }
	]}
/>
