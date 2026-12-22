<script lang="ts">
	import LessonList from '../LessonList.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Lessons – Tonguetied</title>
</svelte:head>

<main>
	<h1>Lessons</h1>
	<LessonList lessons={data.lessons} lang={data.lessonLanguage} />
	<a class="button" href="/teacher">New lesson</a>
</main>

<style>
	main {
		display: grid;
		justify-items: start;
		gap: 1.25rem;
		padding-block: 0.75rem 3rem;
	}

	main > :global(ul) {
		width: 100%;
	}

	h1 {
		margin: 0;
		font: 700 clamp(1.5rem, 6vw, 2.25rem) / 1.2 var(--display);
		letter-spacing: -0.015em;
	}
</style>
