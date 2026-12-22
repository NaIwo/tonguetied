<script lang="ts">
	import { tick } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import Bubble from '#lib/components/Bubble.svelte';
	import Chat from '#lib/components/Chat.svelte';
	import LearnerMessage from '#lib/components/LearnerMessage.svelte';
	import Form from '#lib/components/Form.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import type { AsideSoFar } from '#lib/server/teacher/asides.ts';
	import type { Reply } from '#lib/server/teacher/reply.ts';
	import type { PageProps } from './$types';
	import Extras from './Extras.svelte';
	import Selection from './Selection.svelte';

	let { data, form }: PageProps = $props();

	/** The reply as it is being written. */
	let live = $state<Reply | null>(null);

	/** The answer to a question on the side, as it is being written. */
	let liveAside = $state<AsideSoFar | null>(null);
	/** What the next question on the side is about. */
	let about = $state({ message: '', quote: '' });

	/** Says for a moment what became of a word that was saved. */
	let notice = $state('');
	$effect(() => {
		if (form?.saveError) notice = form.saveError;
		else if (form?.saved !== undefined) notice = form.saved ? 'Saved' : 'You have it already';
		else return;
		const timer = setTimeout(() => (notice = ''), 3000);
		return () => {
			clearTimeout(timer);
			notice = '';
		};
	});

	const lang = $derived(data.learning.code);
	const replying = $derived(data.job?.kind === 'reply');

	/** The latest message gets its corrections while the reply is still being written. */
	const correctionsOf = (index: number) =>
		(index === data.messages.length - 1 && live?.corrections) ||
		(data.messages[index]?.corrections ?? []);

	const scrollToEnd = () => scrollTo({ top: document.documentElement.scrollHeight });

	// Follows the reply as it grows, unless the reader has scrolled up, and only until the message
	// it answers reaches the top: its corrections are there to be read.
	const NEAR_END = 160;
	const BAR = 64;
	let list = $state<HTMLOListElement>();
	function followReply() {
		const { scrollHeight } = document.documentElement;
		const below = scrollHeight - scrollY - innerHeight;
		const answered = [...(list?.querySelectorAll('.said') ?? [])].at(-1);
		if (!answered) return;
		const { top, bottom } = answered.getBoundingClientRect();
		// A long message may leave through the top, so that half of the screen is for the reply.
		const above = Math.max(top - BAR, bottom - innerHeight / 2);
		scrollBy(0, Math.max(0, Math.min(below, above)));
	}
	$effect.pre(() => {
		void live;
		void data.messages;
		const { scrollHeight } = document.documentElement;
		if (scrollHeight - scrollY - innerHeight < NEAR_END) void tick().then(followReply);
	});
	const sent = $derived(data.messages.findLast(({ author }) => author === 'learner')?.id);
	$effect(() => {
		void sent;
		scrollToEnd();
	});
	// SvelteKit goes to the top of a page it opens, after the effects have run.
	afterNavigate(scrollToEnd);

	/** The lesson that has just been finished here. */
	let finished = '';
	$effect(() => {
		if (data.job?.kind === 'review') finished = data.lessonId;
	});
	function showSummary(heading: HTMLElement) {
		if (finished !== data.lessonId) return;
		heading.focus({ preventScroll: true });
		scrollToEnd();
	}
</script>

<svelte:head>
	<title>{data.title} – Tonguetied</title>
</svelte:head>

<JobWatcher
	job={data.job}
	url="/teacher/{data.lessonId}/events"
	onprogress={(progress: Reply | null) => (live = progress)}
/>

<JobWatcher
	job={data.asking}
	url="/teacher/{data.lessonId}/events?aside"
	onprogress={(progress: AsideSoFar | null) => (liveAside = progress)}
/>

<!-- Another lesson gets a new form, without the draft of this one. -->
{#key data.lessonId}
	<Chat
		title={data.title}
		titleLang={data.lessonLanguage}
		character={data.character}
		action="?/send"
		busy={Boolean(data.job)}
		language={data.learning}
		failed={form?.error === undefined ? null : { text: form.text, error: form.error }}
	>
		{#snippet actions()}
			{#if data.canFinish && !data.job}
				<Form action="?/finish">
					{#snippet children()}<button class="link">Finish</button>{/snippet}
				</Form>
			{/if}
			<a class="link lessons" href="/teacher/lessons">Lessons</a>
		{/snippet}

		{#snippet above()}
			<Selection
				{lang}
				{notice}
				onask={(message, quote) => (about = { message, quote })}
			/>
		{/snippet}

		<ol role="log" aria-label="Lesson" bind:this={list}>
			{#each data.messages as { id, author, text }, index (id)}
				<li class={author} data-message={id}>
					{#if author === 'teacher'}
						<Bubble {author} lang={data.lessonLanguage}><Markdown {text} boldLang={lang} /></Bubble>
					{:else}
						<LearnerMessage
							{text}
							corrections={correctionsOf(index)}
							{lang}
							rtl={data.learning.rtl}
							explainedIn={data.lessonLanguage}
						/>
					{/if}
					<Extras
						message={id}
						isTeacher={author === 'teacher'}
						extras={data.extras[id]}
						live={liveAside}
						asking={Boolean(data.asking)}
						failure={data.askingFailed}
						quote={about.message === id ? about.quote : ''}
						onquote={(quote) => (about = { message: quote ? id : '', quote })}
						failed={form?.askError !== undefined && form.messageId === id ? form : null}
						{lang}
						explainedIn={data.lessonLanguage}
					/>
				</li>
			{/each}
		</ol>

		{#if replying}
			{#if live?.text}
				<!-- Screen readers get the whole reply at once, when it is in the list above. -->
				<Bubble author="teacher" lang={data.lessonLanguage} hidden>
					<Markdown text={live.text} boldLang={lang} live />
				</Bubble>
			{:else}
				<Bubble author="teacher" typing />
			{/if}
		{/if}

		{#if data.summary}
			<section aria-labelledby="summary-title" data-message="">
				<h2 id="summary-title" tabindex="-1" data-next {@attach showSummary}>To remember</h2>
				<div lang={data.lessonLanguage}><Markdown text={data.summary} boldLang={lang} /></div>
				<div class="after">
					<a class="button" href="/teacher">New lesson</a>
					{#if data.toSave}
						<Form action="?/saveAll">
							{#snippet children()}<button class="link">Save all to words</button>{/snippet}
						</Form>
					{/if}
				</div>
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
{/key}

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

	h2:focus {
		outline: none;
	}

	h2 {
		margin: 0;
		font: 650 1.1rem / 1.3 var(--display);
	}

	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: start;
		gap: 0.9rem;
		padding-top: 1.4rem;
		border-top: 1px solid var(--separator);
	}

	section > div {
		width: 100%;
	}

	.after {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.75rem;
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
