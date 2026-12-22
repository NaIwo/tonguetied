<script lang="ts">
	import { tick } from 'svelte';
	import Corrections from '#lib/components/Corrections.svelte';
	import Form from '#lib/components/Form.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import type { Reply } from '#lib/server/teacher/reply.ts';
	import { MESSAGE_MAX } from '#lib/validation.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	/** The reply as it is being written. */
	let live = $state<Reply | null>(null);

	const lang = $derived(data.learning.code);
	const dir = $derived(data.learning.rtl ? 'rtl' : undefined);
	const replying = $derived(data.job?.kind === 'reply');

	/** The latest message gets its corrections while the reply is still being written. */
	const correctionsOf = (index: number) =>
		(index === data.messages.length - 1 && live?.corrections) ||
		(data.messages[index]?.corrections ?? []);

	// Keeps the end of the conversation in view, unless the reader has scrolled up.
	const NEAR_END = 160;
	const followEnd = () => {
		const { scrollHeight } = document.documentElement;
		if (scrollHeight - scrollY - innerHeight < NEAR_END)
			void tick().then(() => scrollTo({ top: document.documentElement.scrollHeight }));
	};
	$effect.pre(() => {
		void live;
		void data.job;
		followEnd();
	});
	$effect(() => {
		void data.messages.length;
		scrollTo({ top: document.documentElement.scrollHeight });
	});

	function sendOnEnter(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
		// Enter also confirms a word in Japanese and similar keyboards.
		if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
		event.preventDefault();
		if (!data.job) event.currentTarget.form?.requestSubmit();
	}
</script>

<svelte:head>
	<title>{data.title} – Tonguetied</title>
</svelte:head>

{#key data.job?.id}
	<JobWatcher
		job={data.job}
		url="/teacher/{data.lessonId}/events"
		onprogress={(progress: Reply | null) => (live = progress)}
	/>
{/key}

<main>
	<h1>{data.title}</h1>

	<ol role="log" aria-label="Lesson">
		{#each data.messages as message, index (message.id)}
			<li class={message.author}>
				<span class="who">{message.author === 'teacher' ? 'Teacher' : 'You'}</span>
				{#if message.author === 'teacher'}
					<div class="bubble" lang={data.lessonLanguage}>
						<Markdown text={message.text} boldLang={lang} />
					</div>
				{:else}
					<p class="bubble" {lang} {dir}>{message.text}</p>
				{/if}
				{#if correctionsOf(index).length}
					<Corrections corrections={correctionsOf(index)} {lang} explainedIn={data.lessonLanguage} />
				{/if}
			</li>
		{/each}
	</ol>

	{#if replying}
		<div class="teacher">
			{#if live?.text}
				<!-- Screen readers get the whole reply at once, when it is in the list above. -->
				<div class="bubble" lang={data.lessonLanguage} aria-hidden="true">
					<Markdown text={live.text} boldLang={lang} />
				</div>
			{:else}
				<p class="bubble typing"><i></i><i></i><i></i></p>
			{/if}
		</div>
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
			<span class="hidden">The teacher is writing</span>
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
</main>

<footer>
	<Form action="?/send" reset>
		{#snippet children(pending)}
			{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
			<div class="composer">
				<textarea
					name="text"
					rows="1"
					aria-label="Your message"
					maxlength={MESSAGE_MAX}
					{lang}
					{dir}
					value={form?.text ?? ''}
					autocapitalize="sentences"
					spellcheck="false"
					onkeydown={sendOnEnter}
				></textarea>
				<button class="button" aria-disabled={pending || Boolean(data.job)}>Send</button>
			</div>
		{/snippet}
	</Form>
	{#if data.canFinish && !data.job}
		<Form action="?/finish">
			{#snippet children()}<button class="link">Finish lesson</button>{/snippet}
		</Form>
	{/if}
</footer>

<style>
	main,
	footer {
		width: min(100%, 48rem);
		margin-inline: auto;
		padding-inline: var(--gutter);
	}

	main {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.5rem;
		flex: 1 0 auto;
		align-content: start;
		padding-block: 1rem 2rem;
	}

	h1 {
		margin: 0;
		font: 700 clamp(1.35rem, 5vw, 1.75rem) / 1.25 var(--display);
		letter-spacing: -0.03em;
		overflow-wrap: anywhere;
	}

	h2 {
		margin: 0;
		font: 650 1.1rem / 1.3 var(--display);
	}

	ol {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li,
	.teacher {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: start;
		gap: 0.75rem;
	}

	.learner {
		justify-items: end;
	}

	.learner > :global(ul) {
		width: min(100%, 34rem);
	}

	.bubble {
		max-width: min(100%, 38rem);
		margin: 0;
		padding: 0.9rem 1.25rem 1rem;
		border-radius: 1.5rem 1.5rem 1.5rem 0.3rem;
		background: var(--surface);
		overflow-wrap: anywhere;
	}

	.learner .bubble {
		border-radius: 1.5rem 1.5rem 0.3rem;
		background: var(--accent);
		color: var(--on-accent);
		white-space: pre-wrap;
	}

	.typing {
		display: flex;
		gap: 0.35rem;
		padding-block: 1.35rem;
	}

	.typing i {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: var(--muted);
		animation: pulse 1.2s infinite;
	}

	.typing i:nth-child(2) {
		animation-delay: 0.2s;
	}

	.typing i:nth-child(3) {
		animation-delay: 0.4s;
	}

	@keyframes pulse {
		50% {
			opacity: 0.25;
		}
	}

	section {
		display: grid;
		justify-items: start;
		gap: 0.9rem;
		padding: 1.25rem 1.5rem 1.5rem;
		border: 2px solid var(--line);
		border-radius: 1.5rem;
	}

	.who,
	.hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.status {
		margin: 0;
		color: var(--muted);
	}

	.status:empty {
		display: none;
	}

	.error {
		margin: 0;
		color: var(--error);
		font-weight: 550;
		overflow-wrap: anywhere;
	}

	footer {
		position: sticky;
		bottom: 0;
		padding-block: 0.75rem max(0.75rem, env(safe-area-inset-bottom));
		background: var(--ground);
	}

	.composer {
		display: flex;
		align-items: end;
		gap: 0.65rem;
	}

	textarea {
		flex: 1;
		min-width: 0;
		min-height: 3.25rem;
		max-height: 40svh;
		padding: 0.75rem 1rem;
		border: 2px solid var(--line);
		border-radius: 1.4rem;
		background: var(--ground);
		color: inherit;
		font: inherit;
		field-sizing: content;
		resize: none;
	}

	textarea:hover {
		border-color: var(--muted);
	}

	[aria-disabled='true'] {
		cursor: progress;
		opacity: 0.5;
	}
</style>
