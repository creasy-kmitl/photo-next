<script lang="ts">
	import { Body, Container, Head, Heading, Html, Text } from '@better-svelte-email/components';

	let { name }: { name: string } = $props();
</script>

<Html lang="th">
	<Head />
	<Body class="bg-white font-sans">
		<Container class="p-6">
			<Heading as="h1" class="text-2xl font-semibold">สวัสดี {name}</Heading>
			<Text class="text-base">อีเมลฉบับนี้ใช้เช็กว่า Better Svelte Email ทำงานได้</Text>
		</Container>
	</Body>
</Html>
