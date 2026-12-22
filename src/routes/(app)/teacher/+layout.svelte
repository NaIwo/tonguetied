<script lang="ts">
	import { page } from '$app/state';
	import LessonList from './LessonList.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const onLessonsPage = $derived(page.route.id === '/(app)/teacher/lessons');
</script>

<div class="teacher">
	<div class="page">{@render children()}</div>
	<!-- On a small screen this list has a page of its own. -->
	{#if data.lessons.length && !onLessonsPage}
		<aside aria-labelledby="lessons-title">
			<div class="title">
				<h2 id="lessons-title">Lessons</h2>
				{#if page.params.lesson}<a class="link" href="/teacher">New</a>{/if}
			</div>
			<LessonList lessons={data.lessons} lang={data.lessonLanguage} />
		</aside>
	{/if}
</div>

<style>
	.teacher {
		display: grid;
		flex: 1 0 auto;
		grid-template-columns: minmax(0, 1fr);
		width: min(100%, 80rem);
		margin-inline: auto;
		padding-inline: var(--gutter);
	}

	aside {
		display: none;
	}

	.page {
		display: flex;
		flex-direction: column;
		width: min(100%, 44rem);
		margin-inline: auto;
	}

	.title {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 3.5rem;
	}

	h2 {
		margin: 0;
		font: 650 1.1rem / 1.3 var(--display);
		letter-spacing: -0.015em;
	}

	@media (min-width: 64rem) {
		.page {
			margin-inline: 0;
		}

		/* The list is on the left, under the logo. */
		.teacher:has(aside) {
			gap: clamp(3rem, 7vw, 6rem);
			grid-template-columns: 17rem minmax(0, 1fr);
		}

		aside {
			position: sticky;
			top: 0;
			order: -1;
			display: block;
			align-self: start;
			max-height: 100svh;
			/* Room for the background of the open lesson, whose text lines up with the logo. */
			margin-left: -0.9rem;
			padding: 0 0.9rem 2rem;
			overflow-y: auto;
		}
	}
</style>
