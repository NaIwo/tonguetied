<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { afterNavigate, invalidateAll } from '$app/navigation';
	import Bubble from '#lib/components/Bubble.svelte';
	import Chat from '#lib/components/Chat.svelte';
	import Failure from '#lib/components/Failure.svelte';
	import Form from '#lib/components/Form.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import LearnerMessage from '#lib/components/LearnerMessage.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Onward from '#lib/components/Onward.svelte';
	import Sources from '#lib/components/Sources.svelte';
	import type { AsideSoFar } from '#lib/server/teacher/asides.ts';
	import type { ReplySoFar } from '#lib/server/teacher/reply.ts';
	import { aloud } from '#lib/speech.ts';
	import { talk } from '#lib/talk.svelte.ts';
	import { Tape } from '#lib/tape.svelte.ts';
	import { player } from '#lib/voice.svelte.ts';
	import type { PageProps } from './$types';
	import Extras from './Extras.svelte';
	import Heard from './Heard.svelte';
	import Selection from './Selection.svelte';

	let { data, form }: PageProps = $props();

	/** The reply as it is being written. */
	let live = $state<ReplySoFar | null>(null);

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

	const notPutRight = (message: string) => (form?.heardIn === message ? form : null);
	// The page was from before something else that they have said.
	$effect(() => {
		if (form?.isOld) void invalidateAll();
	});

	/** The reply as it is read aloud, for those who talk. */
	let answer = $state.raw<Tape | null>(null);
	/** How it begins. Only the voice gets to know, and only while the reply is new. */
	let tone = $state('');
	const reply = $derived(replying ? data.job?.id : undefined);
	$effect(() => {
		if (!reply) return;
		// Nobody wants to hear the end of an answer to something else.
		untrack(() => answer?.stop());
		tone = '';
		const tape = untrack(() => talk.isOn) ? new Tape() : null;
		tape?.expect();
		answer = tape;
	});
	const last = $derived(data.messages.findLast(({ author }) => author === 'teacher'));
	const written = $derived(replying ? live?.text : last?.text);
	$effect(() => {
		const lines = aloud(written ?? '', lang, data.lessonLanguage, tone).filter(({ language }) => player.can(language));
		const isComplete = !replying;
		untrack(() => answer?.fill(isComplete ? lines : lines.slice(0, -1), isComplete));
	});
	$effect(() => answer?.follow());
	// The next lesson may be shown by the same page. Only its id, as the rest changes all the time.
	const lesson = $derived(data.lessonId);
	$effect(() => {
		void lesson;
		return () => {
			answer?.stop();
			answer = null;
		};
	});

	const scrollToEnd = () => scrollTo({ top: document.documentElement.scrollHeight });

	// Follows the reply as it grows, unless the reader has scrolled up, and only until the message
	// it answers reaches the top: its corrections are there to be read.
	const NEAR_END = 160;
	const BAR = 68;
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
	url="/lessons/{data.lessonId}/events"
	onprogress={(progress: ReplySoFar | null) => {
		live = progress;
		if (progress?.tone) tone = progress.tone;
	}}
/>

<JobWatcher
	job={data.asking}
	url="/lessons/{data.lessonId}/events?aside"
	onprogress={(progress: AsideSoFar | null) => (liveAside = progress)}
/>

<!-- Another lesson gets a new form, without the draft of this one. -->
{#key data.lessonId}
	<Chat
		title={data.title}
		titleLang={data.lessonLanguage}
		back={{ href: '/lessons', name: 'Lessons' }}
		character={data.character}
		action="?/send"
		lesson={data.lessonId}
		{answer}
		busy={Boolean(data.job)}
		quiet={Boolean(data.summary)}
		language={data.learning}
		failed={form?.error === undefined ? null : { text: form.text, error: form.error }}
	>
		{#snippet actions()}
			{#if data.canFinish && !data.job}
				<Form action="?/finish">
					{#snippet children()}<button class="button quiet">Finish</button>{/snippet}
				</Form>
			{/if}
			<Menu label="This lesson">
				<details>
					<summary class="item">Delete</summary>
					<Form action="?/delete">
						{#snippet children()}<button class="item danger">Delete for good</button>{/snippet}
					</Form>
				</details>
			</Menu>
		{/snippet}

		{#snippet above()}
			<Selection
				{lang}
				{notice}
				onask={(message, quote) => (about = { message, quote })}
			/>
		{/snippet}

		<ol role="log" aria-label="Lesson" bind:this={list}>
			{#each data.messages as { id, author, text, sources, mispronounced }, index (id)}
				<li class={author} data-message={id}>
					{#if author === 'teacher'}
						<Bubble {author} lang={data.lessonLanguage}><Markdown {text} boldLang={lang} /></Bubble>
						<Sources {sources} />
					{:else}
						<LearnerMessage
							{text}
							corrections={correctionsOf(index)}
							{mispronounced}
							{lang}
							rtl={data.learning.rtl}
							explainedIn={data.lessonLanguage}
						/>
						{#if id === data.lastSaid && !data.job}
							<Heard message={id} text={notPutRight(id)?.heard ?? text} error={notPutRight(id)?.heardError} {lang} />
						{/if}
					{/if}
					<Extras
						message={id}
						isTeacher={author === 'teacher'}
						isLatest={id === last?.id}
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
			<section class="panel" aria-labelledby="summary-title" data-message="">
				<h2 id="summary-title" tabindex="-1" data-next {@attach showSummary}>To remember</h2>
				<div lang={data.lessonLanguage}><Markdown text={data.summary} boldLang={lang} /></div>
				{#if data.held.length}
					<h3>Mistakes</h3>
					<ul class="mistakes" role="list">
						{#each data.held as { id, text, corrections } (id)}
							<li>
								<LearnerMessage
									{text}
									{corrections}
									{lang}
									rtl={data.learning.rtl}
									explainedIn={data.lessonLanguage}
								/>
							</li>
						{/each}
					</ul>
				{/if}
				{#if data.toSave}
					<Form action="?/saveAll">
						{#snippet children()}<button class="chip">Save all to words</button>{/snippet}
					</Form>
				{/if}
				<Onward next={data.next}>
					<Form action="/lessons?/start">
						{#snippet children(pending)}
							<button class="button quiet">{pending ? 'Starting…' : 'One more'}</button>
						{/snippet}
					</Form>
				</Onward>
			</section>
		{/if}

		<p class="status" role="status">
			{#if live?.isSearching}
				Looking it up…
			{:else if replying}
				<span class="visually-hidden">The teacher is writing</span>
			{:else if data.job}
				Going over the lesson…
			{/if}
		</p>
		{#if !data.job && (data.failure || data.waitsForReply)}
			<Failure reason={data.failure ?? 'The teacher has not answered yet.'}>
				{#if data.waitsForReply}
					<Form action="?/retry">
						{#snippet children()}<button class="button">Try again</button>{/snippet}
					</Form>
				{/if}
			</Failure>
		{/if}
	</Chat>
{/key}

<style>
	ol {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
	}

	li {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.6rem;
	}

	section > div,
	.mistakes {
		width: 100%;
	}

	.mistakes {
		display: grid;
		gap: 0.75rem;
	}

	.status {
		color: var(--muted);
	}

	.status:not(:has(*)):empty,
	.status:has(.visually-hidden) {
		height: 0;
	}
</style>
