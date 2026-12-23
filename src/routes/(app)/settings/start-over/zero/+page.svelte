<script lang="ts">
	import DeleteCourse from '#lib/components/DeleteCourse.svelte';
	import Page from '#lib/components/Page.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const title = $derived(`Start ${data.course.name} from zero`);
</script>

<svelte:head>
	<title>{title} – Tonguetied</title>
</svelte:head>

<Page {title} back={{ href: '/settings/start-over', name: 'Start over' }} narrow>
	<DeleteCourse course={data.course} {title} button="Delete and start from zero">
		<p>Then you choose your level again and begin. This cannot be undone.</p>
	</DeleteCourse>
</Page>
