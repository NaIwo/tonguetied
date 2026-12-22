<script lang="ts">
	import { tick } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import Bubble from '#lib/components/Bubble.svelte';
	import Chat from '#lib/components/Chat.svelte';
	import Corrections from '#lib/components/Corrections.svelte';
	import Form from '#lib/components/Form.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import type { Reply } from '#lib/server/teacher/reply.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	/** The reply as it is being written. */
	let live = $state<Reply | null>(null);

	const lang = $derived(data.learning.code);
	const replying = $derived(data.job?.kind === 'reply');

	/** The latest message gets its corrections while the reply is still being written. */
	const correctionsOf = (index: number) =>
		(index === data.messages.length - 1 && live?.corrections) ||
		(data.messages[index]?.corrections ?? []);

	// Keeps the end of the conversation in view, unless the reader has scrolled up.
	const NEAR_END = 160;
	const scrollToEnd = () => scrollTo({ top: document.documentElement.scrollHeight });
	$effect.pre(() => {
		void live;
		void data.job;
		const { scrollHeight } = document.documentElement;
		if (scrollHeight - scrollY - innerHeight < NEAR_END) void tick().then(scrollToEnd);
	});
	$effect(() => {
		void data.messages.length;
		scrollToEnd();
	});
	// SvelteKit goes to the top of a page it opens, after the effects have run.
	afterNavigate(scrollToEnd);
</script>

<svelte:head>
	<title>{data.title} – Tonguetied</title>
</svelte:head>

<JobWatcher
	job={data.job}
	url="/teacher/{data.lessonId}/events"
	onprogress={(progress: Reply | null) => (live = progress)}
/>

<Chat
	title={data.title}
	action="?/send"
	busy={Boolean(data.job)}
	language={data.learning}
	failed={form}
>
	{#snippet actions()}
		{#if data.canFinish && !data.job}
			<Form action="?/finish">
				{#snippet children()}<button class="link">Finish</button>{/snippet}
			</Form>
		{/if}
		<a class="link lessons" href="/teacher/lessons">Lessons</a>
	{/snippet}

	<ol role="log" aria-label="Lesson">
		{#each data.messages as { id, author, text }, index (id)}
			<li>
				{#if author === 'teacher'}
					<Bubble {author} lang={data.lessonLanguage}><Markdown {text} boldLang={lang} /></Bubble>
				{:else}
					<Bubble {author} {lang} dir={data.learning.rtl ? 'rtl' : undefined}>{text}</Bubble>
				{/if}
				{#if correctionsOf(index).length}
					<Corrections
						corrections={correctionsOf(index)}
						{lang}
						explainedIn={data.lessonLanguage}
					/>
				{/if}
			</li>
		{/each}
	</ol>

	{#if replying}
		{#if live?.text}
			<!-- Screen readers get the whole reply at once, when it is in the list above. -->
			<Bubble author="teacher" lang={data.lessonLanguage} hidden>
				<Markdown text={live.text} boldLang={lang} />
			</Bubble>
		{:else}
			<Bubble author="teacher" typing />
		{/if}
	{/if}

	{#if data.summary}
		<section aria-labelledby="summary-title">
			<h2 id="summary-title">Summary</h2>
			<div lang={data.lessonLanguage}><Markdown text={data.summary} boldLang={lang} /></div>
			<a class="button" href="/teacher">New lesson</a>
		</section>
	{/if}

	<p class="status" role="status">
		{#if replying}
			<span class="visually-hidden">The teacher is writing</span>
		{:else if data.job}
			Going over the lesson…
		{:else if data.failure}
			<span class="error">{data.failure}</span>
		{/if}
	</p>
	{#if data.waitsForReply && !data.job}
		<Form action="?/retry">
			{#snippet children()}<button class="button">Try again</button>{/snippet}
		</Form>
	{/if}
</Chat>

<style>
	ol {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.1rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.7rem;
	}

	li > :global(ul) {
		justify-self: end;
		width: min(100%, 32rem);
	}

	h2 {
		margin: 0;
		font: 650 1.1rem / 1.3 var(--display);
	}

	section {
		display: grid;
		justify-items: start;
		gap: 0.9rem;
		padding: 1.25rem 1.5rem 1.5rem;
		border: 2px solid var(--line);
		border-radius: 1.5rem;
	}

	.status {
		margin: 0;
		color: var(--muted);
	}

	.status:not(:has(*)):empty,
	.status:has(.visually-hidden) {
		height: 0;
	}

	.error {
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
