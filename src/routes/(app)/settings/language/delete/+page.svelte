<script lang="ts">
	import DeleteCourse from '#lib/components/DeleteCourse.svelte';
	import Page from '#lib/components/Page.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const title = $derived(`Delete ${data.course.name}`);
</script>

<svelte:head>
	<title>{title} – Tonguetied</title>
</svelte:head>

<Page {title} back={{ href: '/settings/language', name: 'I am learning' }} narrow>
	<DeleteCourse course={data.course} {title} button="Delete for good">
		<p>
			You stop learning {data.course.name}. This cannot be undone. To go on learning it, <a
				href="/settings/start-over">start over</a
			> instead.
		</p>
	</DeleteCourse>
</Page>
