<script lang="ts">
	// Under a message: its words, ready to be saved, and questions that stay out of the lesson.
	import { tick, untrack } from 'svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import Phrases from '#lib/components/Phrases.svelte';
	import Sources from '#lib/components/Sources.svelte';
	import type { Aside, AsideSoFar } from '#lib/server/teacher/asides.ts';

	type Props = {
		message: string;
		isTeacher: boolean;
		/** The one people are at. The others only have a small button. */
		isLatest: boolean;
		extras?: { phrases: { term: string; isSaved: boolean }[]; asides: Aside[] };
		/** The answer that is being written, to a question about any of the messages. */
		live: AsideSoFar | null;
		asking: boolean;
		failure: string | null;
		/** What is marked in the message for the next question. */
		quote: string;
		onquote: (quote: string) => void;
		/** A question that could not be asked. */
		failed: { question: string; quote: string; askError: string } | null;
		lang: string;
		explainedIn: string;
	};
	let {
		message,
		isTeacher,
		isLatest,
		extras,
		live,
		asking,
		failure,
		quote,
		onquote,
		failed,
		lang,
		explainedIn
	}: Props = $props();

	const { phrases, asides } = $derived(extras ?? { phrases: [], asides: [] });
	const marked = $derived(quote || failed?.quote || '');

	let isOpen = $state(false);
	let field = $state<HTMLInputElement>();
	let asked = $state<HTMLElement>();
	const question = $derived(asked?.querySelector<HTMLElement>('.aside:last-of-type > summary'));
	$effect(() => {
		if (!quote) return;
		isOpen = true;
		void tick().then(() => {
			field?.focus({ preventScroll: true });
			field?.scrollIntoView({ block: 'center' });
		});
	});
	/** The question asked last is the one to read. */
	const latest = $derived(asides.at(-1)?.id);
	let seen = untrack(() => latest);
	$effect(() => {
		if (latest === seen) return;
		seen = latest;
		// Asked, so there is room for the answer.
		untrack(() => {
			isOpen = false;
			onquote('');
			// The field that had the focus is gone.
			void tick().then(() => question?.focus({ preventScroll: true }));
		});
	});

	/** Under the last message it would open behind the field. */
	function follow({ currentTarget }: Event & { currentTarget: HTMLDetailsElement }) {
		if (currentTarget.open && !isOpen) currentTarget.scrollIntoView({ block: 'nearest' });
		isOpen = currentTarget.open;
	}
</script>

<div class="asides" bind:this={asked}>
{#each asides as { id, quote, question, answer, sources } (id)}
	{const text = $derived(answer ?? (live?.id === id ? live.text : ''))}
	<details class="aside" open={!answer || id === latest}>
		<summary>
			{#if quote}<q {lang} dir="auto">{quote}</q>{/if}
			<span dir="auto">{question}</span>
		</summary>
		<div class="answer" lang={explainedIn} aria-busy={!answer && asking}>
			{#if text}
				<Markdown {text} boldLang={lang} live={!answer} />
			{:else if asking}
				<p class="muted" role="status">{live?.id === id && live.isSearching ? 'Looking it up…' : '…'}</p>
			{:else}
				<p class="error" role="alert">{failure ?? 'There is no answer yet.'}</p>
				<Form action="?/askAgain">
					{#snippet children()}
						<button class="link" name="aside" value={id}>Try again</button>
					{/snippet}
				</Form>
			{/if}
			<Sources {sources} />
			{#if answer}
				<Form action="?/removeAside">
					{#snippet children()}
						<button class="link small" name="aside" value={id}>Remove</button>
					{/snippet}
				</Form>
			{/if}
		</div>
	</details>
{/each}
</div>

{#if isTeacher || quote || failed}
	<details class="tools" open={isOpen || Boolean(failed)} ontoggle={follow}>
		{#if isLatest}
			<summary data-next>Words and questions</summary>
		{:else}
			<summary class="round" aria-label="Words and questions" data-next><Icon name="more" /></summary>
		{/if}
		<div class="panel">
			{#if phrases.length}
				<Phrases {phrases} {lang} from={{ message }} />
			{/if}
			<Form action="?/ask" reset>
				{#snippet children(pending)}
					<input type="hidden" name="message" value={message} />
					<input type="hidden" name="quote" value={marked} />
					{#if marked}
						<p class="marked">
							<q {lang} dir="auto">{marked}</q>
							<button type="button" class="link small" onclick={() => onquote('')}>Clear</button>
						</p>
					{/if}
					<div class="ask">
						<input
							bind:this={field}
							name="question"
							aria-label="Ask about this"
							placeholder="Ask about this"
							value={failed?.question}
							maxlength="500"
							autocomplete="off"
							enterkeyhint="send"
							aria-invalid={failed ? 'true' : undefined}
							aria-describedby={failed ? `${message}-error` : undefined}
						/>
						<button class="round" aria-label="Ask" aria-disabled={pending || asking}>
							<Icon name="send" />
						</button>
					</div>
					{#if failed}<p class="error" id="{message}-error">{failed.askError}</p>{/if}
				{/snippet}
			</Form>
		</div>
	</details>
{/if}

<style>
	.asides {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
	}

	.asides:empty {
		display: none;
	}

	details {
		min-width: 0;
	}

	/* The field lies over the end of the page. */
	.tools {
		scroll-margin-block: 5rem 6rem;
	}

	.tools summary.round {
		display: inline-grid;
		margin-block: -0.6rem;
		margin-left: -0.6rem;
	}

	.tools summary:not(.round) {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		margin-block: -0.5rem;
		color: var(--muted);
		font-size: 0.95rem;
		font-weight: 550;
		text-decoration: underline;
		text-underline-offset: 0.25em;
	}

	.tools summary:hover {
		color: var(--text);
	}

	.panel {
		gap: 0.9rem;
		margin-top: 0.6rem;
		padding: 0.9rem;
		border-radius: var(--bubble);
	}

	.ask {
		position: relative;
	}

	.ask input {
		padding-right: 3.5rem;
		border-radius: 1.5rem;
	}

	.ask .round {
		position: absolute;
		top: 0.125rem;
		right: 0.125rem;
		color: var(--accent);
	}

	.round[aria-disabled='true'] {
		opacity: 0.45;
		cursor: progress;
	}

	.marked {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	q {
		color: var(--accent);
		overflow-wrap: anywhere;
	}

	/* Set back from the conversation, because it is not a part of it. */
	.aside {
		margin-left: 0.4rem;
		padding-left: 1rem;
		border-left: 2px solid var(--line);
		font-size: 1rem;
	}

	.aside summary {
		display: flex;
		flex-wrap: wrap;
		gap: 0.1rem 0.6rem;
		padding-block: 0.6rem;
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.aside summary:hover {
		text-decoration: underline;
	}

	.answer {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		padding-bottom: 0.25rem;
	}

	.small {
		color: var(--muted);
		font-size: 0.95rem;
		font-weight: 500;
	}
</style>
