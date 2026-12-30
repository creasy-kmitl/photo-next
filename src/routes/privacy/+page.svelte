<script lang="ts">
	import LegalPage from '#lib/components/legal-page.svelte';
	import { contactEmail as email } from '#lib/legal.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<!-- Says what the code does. Change it, and the date, together with the code. -->
<LegalPage
	title={m.privacy_title()}
	updated="2026-12-30"
	intro={m.privacy_intro()}
	user={data.user}
	sections={[
		{
			title: m.privacy_removal(),
			text: [m.privacy_removal_how({ email }), m.privacy_removal_after()]
		},
		{
			title: m.privacy_kept(),
			points: [
				m.privacy_kept_photos(),
				m.privacy_kept_faces(),
				m.privacy_kept_account(),
				m.privacy_kept_login(),
				m.privacy_kept_activity(),
				m.privacy_kept_searches(),
				m.privacy_kept_history(),
				m.privacy_kept_requests(),
				m.privacy_kept_helpers(),
				m.privacy_kept_storage()
			]
		},
		{ title: m.privacy_use(), text: [m.privacy_use_what(), m.privacy_use_not()] },
		{
			id: 'faces',
			title: m.privacy_faces(),
			text: [
				m.privacy_faces_how(),
				m.privacy_faces_who(),
				m.privacy_faces_delete({ email }),
				m.privacy_faces_children({ email })
			]
		},
		{
			title: m.privacy_seen(),
			points: [
				m.privacy_seen_public(),
				m.privacy_seen_limited(),
				m.privacy_seen_credit({ setting: m.credit_label() }),
				m.privacy_seen_admins(),
				m.privacy_seen_requests(),
				m.privacy_seen_helpers(),
				m.privacy_seen_storage(),
				m.privacy_seen_favorites()
			]
		},
		{
			title: m.privacy_services(),
			text: [m.privacy_services_why()],
			points: [
				{ name: 'Cloudflare', text: m.privacy_service_cloudflare() },
				{ name: 'Creasy', text: m.privacy_service_creasy() },
				{ name: 'Google', text: m.privacy_service_google() },
				{ name: m.privacy_service_pictures(), text: m.privacy_service_pictures_what() },
				{ name: 'OpenFreeMap', text: m.privacy_service_map() }
			]
		},
		{
			title: m.privacy_cookies(),
			text: [m.privacy_cookies_login(), m.privacy_cookies_settings()]
		},
		{ title: m.privacy_time(), text: [m.privacy_time_none(), m.privacy_time_backup()] },
		{
			title: m.privacy_delete(),
			text: [m.privacy_delete_gone(), m.privacy_delete_stays({ email }), m.privacy_delete_storage()]
		},
		{
			title: m.privacy_rights(),
			text: [
				m.privacy_rights_who({ email }),
				m.privacy_rights_what(),
				m.privacy_rights_how({ email })
			]
		}
	]}
/>
