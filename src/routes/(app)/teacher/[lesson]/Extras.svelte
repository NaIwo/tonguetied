<script lang="ts">
	// Under a message: its words, ready to be saved, and questions that stay out of the lesson.
	import { tick, untrack } from 'svelte';
	import Form from '#lib/components/Form.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import type { Aside, AsideSoFar } from '#lib/server/teacher/asides.ts';

	type Props = {
		message: string;
		isTeacher: boolean;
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
</script>

<div class="asides" bind:this={asked}>
{#each asides as { id, quote, question, answer } (id)}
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
				<p class="muted" role="status">…</p>
			{:else}
				<p class="error" role="alert">{failure ?? 'There is no answer yet.'}</p>
				<Form action="?/askAgain">
					{#snippet children()}
						<button class="link" name="aside" value={id}>Try again</button>
					{/snippet}
				</Form>
			{/if}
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
	<details class="tools" open={isOpen || Boolean(failed)} ontoggle={({ currentTarget }) => (isOpen = currentTarget.open)}>
		<summary data-next>Save or ask</summary>
		<div class="panel">
			{#if phrases.length}
				<Form action="?/save" keepLatest>
					{#snippet children(_pending, choice)}
						<input type="hidden" name="message" value={message} />
						<ul aria-label="Save to words" {lang}>
							{#each phrases as { term, isSaved } (term)}
								{const done = $derived(isSaved || choice === term)}
								<li>
									<button name="term" value={term} class={{ done }} disabled={isSaved}>
										<span dir="auto">{term}</span>
										<svg viewBox="0 0 24 24" aria-hidden="true">
											<path d={done ? 'm5 13 4.5 4.5L19 7' : 'M12 5v14M5 12h14'} />
										</svg>
										{#if isSaved}<span class="visually-hidden" lang="en">saved</span>{/if}
									</button>
								</li>
							{/each}
						</ul>
					{/snippet}
				</Form>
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
							aria-label="A question on the side"
							placeholder="A question on the side"
							value={failed?.question ?? ''}
							maxlength="500"
							autocomplete="off"
							enterkeyhint="send"
							aria-invalid={failed ? 'true' : undefined}
							aria-describedby={failed ? `${message}-error` : undefined}
						/>
						<button class="send" aria-label="Ask" aria-disabled={pending || asking}>
							<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6" /></svg>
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

	summary {
		list-style: none;
		cursor: pointer;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	.tools summary {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		margin-block: -0.6rem;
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
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.9rem;
		margin-top: 0.6rem;
	}

	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		max-width: 100%;
	}

	li button {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		max-width: 100%;
		min-height: 2.75rem;
		padding: 0.35rem 0.8rem 0.35rem 1rem;
		border: 0;
		border-radius: 1.3rem 1.3rem 1.3rem 0.3rem;
		background: var(--raised);
		color: var(--text);
		font: 600 1rem / 1.3 var(--body);
		text-align: start;
		overflow-wrap: anywhere;
		cursor: pointer;
	}

	li button:not(.done):hover {
		background: var(--accent);
		color: var(--on-accent);
	}

	.done {
		background: var(--surface);
		cursor: default;
	}

	svg {
		flex: none;
		width: 1.1rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.done svg {
		color: var(--success);
	}

	.ask {
		position: relative;
	}

	.ask input {
		width: 100%;
		min-height: 3rem;
		padding: 0.5rem 3.5rem 0.5rem 1.1rem;
		border: 2px solid var(--line);
		border-radius: 1.5rem;
		background: var(--ground);
		color: inherit;
		font: inherit;
	}

	.ask input::placeholder {
		color: var(--muted);
		opacity: 1;
	}

	.ask [aria-invalid] {
		border-color: var(--error);
	}

	.send {
		position: absolute;
		top: 0.125rem;
		right: 0.125rem;
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		color: var(--accent);
		cursor: pointer;
	}

	.send:hover {
		background: var(--raised);
	}

	.send[aria-disabled='true'] {
		opacity: 0.45;
		cursor: progress;
	}

	.marked {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin: 0;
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

	.muted,
	.error {
		margin: 0;
		color: var(--muted);
	}

	.error {
		color: var(--error);
	}
</style>
