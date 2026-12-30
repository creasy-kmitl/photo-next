<script lang="ts">
	import {
		Body,
		Button,
		Container,
		Head,
		Heading,
		Html,
		Text
	} from '@better-svelte-email/components';

	/** `more`: from someone who makes albums already. `email`: null when it is not verified. */
	type Props = {
		more: boolean;
		name: string;
		email: string | null;
		team: string;
		purpose: string;
		albums: number;
		link: string;
	};
	let { more, name, email, team, purpose, albums, link }: Props = $props();
</script>

<Html lang="th">
	<Head />
	<Body class="bg-white font-sans">
		<Container class="p-6">
			<Heading as="h1" class="text-xl font-semibold">
				{more ? 'มีคนขอสร้างอัลบั้มเพิ่ม' : 'มีคนขอใช้ระบบ'}
			</Heading>
			<Text class="text-base">{name}{email ? ` (${email})` : ''}</Text>
			<Text class="text-base">ทีม: {team}</Text>
			<Text class="text-base">จำนวนที่ขอ: {albums} อัลบั้ม</Text>
			<Text class="text-base whitespace-pre-line">จะใช้ทำอะไร: {purpose}</Text>
			<Button href={link} class="rounded-lg bg-black px-4 py-3 text-base text-white">
				เปิดดูคำขอ
			</Button>
		</Container>
	</Body>
</Html>
