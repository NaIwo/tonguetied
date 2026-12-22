<script lang="ts">
	import Bubble from '#lib/components/Bubble.svelte';
	import Chat from '#lib/components/Chat.svelte';
	import Form from '#lib/components/Form.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Teacher – Tonguetied</title>
</svelte:head>

<JobWatcher job={data.job} url="/teacher/events" />

<Chat
	title="{data.learning.name} {data.level}"
	action="?/start"
	busy={false}
	language={data.learning}
	failed={form}
>
	{#snippet actions()}
		{#if data.lessons.length}<a class="link lessons" href="/teacher/lessons">Lessons</a>{/if}
	{/snippet}

	<div role="log" aria-label="Lesson">
		{#if data.job}
			<Bubble author="teacher" typing />
		{:else if data.opening}
			<Bubble author="teacher" lang={data.lessonLanguage}>
				<Markdown text={data.opening.greeting} boldLang={data.learning.code} />
			</Bubble>
		{/if}
	</div>

	<p class="visually-hidden" role="status">{data.job ? 'The teacher is writing' : ''}</p>

	{#if data.opening}
		<Form action="?/start">
			{#snippet children()}
				<ul lang={data.lessonLanguage}>
					{#each data.opening?.ideas ?? [] as idea (idea)}
						<li><button name="text" value={idea}>{idea}</button></li>
					{/each}
				</ul>
			{/snippet}
		</Form>
	{:else if data.failure && !data.job}
		<p class="error" role="alert">{data.failure}</p>
		<Form action="?/retry">
			{#snippet children()}<button class="button">Try again</button>{/snippet}
		</Form>
	{/if}
</Chat>

<style>
	[role='log'] {
		display: grid;
	}

	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li button {
		min-height: 2.75rem;
		padding: 0.5rem 1.1rem;
		border: 2px solid var(--line);
		border-radius: 1.4rem 1.4rem 0.3rem;
		background: none;
		color: var(--text);
		font: 550 1rem / 1.35 var(--body);
		text-align: left;
		overflow-wrap: anywhere;
		cursor: pointer;
	}

	li button:hover {
		border-color: var(--accent);
	}

	.error {
		margin: 0;
		color: var(--error);
		font-weight: 550;
		overflow-wrap: anywhere;
	}

	@media (min-width: 64rem) {
		.lessons {
			display: none;
		}
	}
</style>
