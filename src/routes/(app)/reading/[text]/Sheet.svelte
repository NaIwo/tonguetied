<script lang="ts">
	// What is known about the marked passage, and everything that can be done with it. On a phone it
	// comes up from the bottom; where there is room, it lies next to the text.
	import type { ComponentProps } from 'svelte';
	import Form from '#lib/components/Form.svelte';
	import {
		NOTE_NAMES,
		QUESTION_MAX,
		withoutMarks,
		type Gloss,
		type NoteKind,
		type Passage
	} from '#lib/reading.ts';
	import type { NoteSoFar } from '#lib/server/reading/writer.ts';
	import { TERM_MAX } from '#lib/words.ts';
	import Answer from './Answer.svelte';

	type Props = {
		to: (action: string) => string;
		page: number;
		passage: Passage;
		gloss: Gloss | null;
		/** Claude is being asked for the gloss. */
		looking: boolean;
		lookError: string;
		/** The word it is in the vocabulary. */
		saved: string | undefined;
		saveError: string | undefined;
		notes: ComponentProps<typeof Answer>['note'][];
		live: NoteSoFar | null;
		asking: boolean;
		failure: string | null;
		failed: { question: string; questionError?: string } | null;
		lang: string;
		native: string;
		explainedIn: string;
		/** Takes the whole sentence instead. Not there if it is one already. */
		onwiden: (() => void) | null;
		onretry: () => void;
		onresize: () => void;
		onclose: () => void;
	};
	let {
		to,
		page,
		passage,
		gloss,
		looking,
		lookError,
		saved,
		saveError,
		notes,
		live,
		asking,
		failure,
		failed,
		lang,
		native,
		explainedIn,
		onwiden,
		onretry,
		onresize,
		onclose
	}: Props = $props();

	const ASKS = Object.entries(NOTE_NAMES) as [Exclude<NoteKind, 'question'>, string][];
	const quote = $derived(withoutMarks(passage.text));
	const term = $derived(gloss?.base ?? quote);
	/** Not if the dictionary only puts an article in front. */
	const isOtherForm = $derived(
		gloss !== null && !` ${gloss.base.toLowerCase()} `.includes(` ${gloss.text.toLowerCase()} `)
	);

	const [newest, ...older] = $derived(notes.toReversed());
	/** Only one answer is written at a time. */
	const isElsewhere = $derived(asking && !(newest && !newest.answer));

	let sheet = $state<HTMLElement>();
	const id = $derived(newest?.id);
	$effect(() => {
		if (id) sheet?.scrollTo({ top: 0 });
	});
	/** It grows when a meaning arrives or an answer is written. */
	$effect(() => {
		if (!sheet) return;
		const observer = new ResizeObserver(() => onresize());
		observer.observe(sheet);
		return () => observer.disconnect();
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
	class="sheet"
	aria-label="Marked text"
	bind:this={sheet}
	onkeydown={(event) => event.key === 'Escape' && onclose()}
>
	<div class="top">
		<div class="head" aria-live="polite">
			{#if gloss}
				<p class="term" {lang} dir="auto" tabindex="-1" data-head>{gloss.base}</p>
				<p lang={native} dir="auto">{gloss.meaning}</p>
				{#if gloss.note || isOtherForm}
					<p class="form">
						{#if isOtherForm}
							<span {lang} dir="auto">{gloss.text}</span>{gloss.note ? ': ' : ''}
						{/if}<span lang={native}>{gloss.note}</span>
					</p>
				{/if}
			{:else}
				<p class={quote.length > 40 ? 'passage' : 'term'} {lang} dir="auto" tabindex="-1" data-head>
					{quote}
				</p>
				{#if looking}
					<p class="muted">Looking it up…</p>
				{:else if lookError}
					<p class="error">
						{lookError}
						<button type="button" class="link small" onclick={onretry}>Try again</button>
					</p>
				{/if}
			{/if}
		</div>
		<div class="side">
			{#if saved}
				<a class="chip done" href="/words/{saved}" data-next>
					Saved
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 13 4.5 4.5L19 7" /></svg>
				</a>
			{:else if term.length <= TERM_MAX}
				<Form action={to('save')}>
					{#snippet children(pending)}
						<input type="hidden" name="page" value={page} />
						<input type="hidden" name="start" value={passage.start} />
						<input type="hidden" name="meaning" value={gloss?.meaning ?? ''} />
						<button class={['chip', { main: gloss }]} name="term" value={term} disabled={looking}>
							{pending ? 'Saving…' : 'Save'}
						</button>
					{/snippet}
				</Form>
			{/if}
			<button type="button" class="close" aria-label="Close" onclick={onclose}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
			</button>
		</div>
	</div>
	{#if saveError}<p class="error" role="alert">{saveError}</p>{/if}

	<p class="visually-hidden" role="status">
		{newest ? (newest.answer ? 'Answer ready' : asking ? 'Writing the answer' : '') : ''}
	</p>
	{#if newest}
		<div class="answers">
			{#key newest.id}
				<Answer {to} note={newest} titled {page} {live} {asking} {failure} {lang} {explainedIn} />
			{/key}
			{#each older as note (note.id)}
				<details>
					<summary dir="auto">{note.kind === 'question' ? note.question : NOTE_NAMES[note.kind]}</summary>
					<Answer {to} {note} {page} {live} {asking} {failure} {lang} {explainedIn} />
				</details>
			{/each}
		</div>
	{/if}

	<Form action={to('note')} reset>
		{#snippet children(pending)}
			{const isBusy = $derived(pending || asking)}
			{const onclick = $derived((event: Event) => isBusy && event.preventDefault())}
			<input type="hidden" name="page" value={page} />
			<input type="hidden" name="start" value={passage.start} />
			<input type="hidden" name="quote" value={passage.text} />
			<!-- What Enter in the field presses. -->
			<button
				class="visually-hidden"
				name="kind"
				value="question"
				tabindex="-1"
				aria-hidden="true"
				{onclick}
			></button>
			<div class="asks">
				{#each ASKS as [kind, name] (kind)}
					<button class="chip" name="kind" value={kind} aria-disabled={isBusy} {onclick}>{name}</button>
				{/each}
			</div>
			<div class="own">
				{#if onwiden}
					<button type="button" class="chip" onclick={onwiden}>Whole sentence</button>
				{/if}
				<div class="ask">
					<input
						name="question"
						aria-label="Your question about it"
						placeholder="Ask about it"
						value={failed?.question ?? ''}
						maxlength={QUESTION_MAX}
						autocomplete="off"
						enterkeyhint="send"
						aria-invalid={failed?.questionError ? 'true' : undefined}
						aria-describedby={failed?.questionError ? 'question-error' : undefined}
					/>
					<button
						class="send"
						name="kind"
						value="question"
						aria-label="Ask"
						aria-disabled={isBusy}
						{onclick}
					>
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6" /></svg>
					</button>
				</div>
			</div>
			{#if isElsewhere}<p class="form">Still writing the last answer…</p>{/if}
			{#if failed?.questionError}
				<p class="error" id="question-error" role="alert">{failed.questionError}</p>
			{/if}
		{/snippet}
	</Form>
</section>

<style>
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(1rem);
		}
	}

	.sheet {
		position: fixed;
		inset: auto auto 0 max(0px, var(--start) - 1.25rem);
		z-index: 2;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 0.8rem;
		width: min(100%, 40.5rem);
		max-height: 62svh;
		padding: 0 1.25rem calc(1rem + env(safe-area-inset-bottom));
		overflow-y: auto;
		overscroll-behavior: contain;
		border-radius: 1.6rem 1.6rem 0 0;
		background: var(--surface);
		box-shadow: 0 0 2.5rem #000b;
		animation: arrive 0.16s ease-out;
	}

	@media (min-width: 66rem) {
		.sheet {
			inset: auto auto 1.5rem calc(var(--start) + 40rem);
			width: 21rem;
			max-height: calc(100svh - 7rem);
			border-radius: 1.6rem 1.6rem 1.6rem 0.3rem;
		}
	}

	.top {
		position: sticky;
		top: 0;
		z-index: 1;
		display: flex;
		align-items: start;
		justify-content: space-between;
		gap: 0.75rem;
		padding-top: 1rem;
		background: var(--surface);
	}

	.side {
		display: flex;
		flex: none;
		gap: 0.25rem;
	}

	.head {
		display: grid;
		gap: 0.15rem;
		min-width: 0;
	}

	p {
		margin: 0;
		overflow-wrap: anywhere;
	}

	.term {
		font: 650 1.4rem / 1.3 var(--display);
	}

	.passage {
		display: -webkit-box;
		overflow: hidden;
		font-weight: 550;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
	}

	.muted,
	.form {
		color: var(--muted);
	}

	.form {
		font-size: 0.95rem;
	}

	.error {
		color: var(--error);
	}

	.small {
		min-height: 2rem;
		font-size: 0.95rem;
	}

	.close {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		margin-right: -0.6rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		color: var(--muted);
		cursor: pointer;
	}

	.close:hover {
		background: var(--raised);
		color: var(--text);
	}

	svg {
		width: 1.25rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.asks,
	.own {
		display: flex;
		gap: 0.5rem;
	}

	/* The three fit next to each other on the smallest phone, unless the letters are very large. */
	.asks,
	.own {
		flex-wrap: wrap;
	}

	.own .chip {
		white-space: nowrap;
	}

	.asks .chip {
		flex: 1 1 auto;
		justify-content: center;
		padding-inline: 0.55rem;
	}

	@media (max-width: 22rem) {
		.asks .chip {
			padding-inline: 0.4rem;
		}
	}

	/* There is room to write once somebody does. */
	.own:has(input:not(:placeholder-shown)) > .chip {
		display: none;
	}

	.sheet :global(form) {
		gap: 0.7rem;
	}

	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		min-height: 2.75rem;
		padding: 0.35rem 1rem;
		border: 0;
		border-radius: 1.3rem 1.3rem 1.3rem 0.3rem;
		background: var(--raised);
		color: var(--text);
		font: 600 1rem / 1.3 var(--body);
		text-align: start;
		text-decoration: none;
		cursor: pointer;
	}

	.chip svg {
		width: 1.1rem;
		color: var(--success);
	}

	.main {
		background: var(--accent);
		color: var(--on-accent);
	}

	/* On a phone the last button would stay lit after it has been tapped. */
	@media (hover: hover) {
		.chip:not(.done, [aria-disabled='true']):hover {
			background: var(--accent);
			color: var(--on-accent);
		}
	}

	.done {
		background: none;
		padding-inline: 0;
	}

	.done:hover {
		text-decoration: underline;
	}

	.chip:disabled,
	.chip[aria-disabled='true'] {
		opacity: 0.5;
		cursor: progress;
	}

	.ask {
		position: relative;
		flex: 1 1 9rem;
		min-width: 0;
	}

	.ask input {
		width: 100%;
		min-height: 2.75rem;
		padding: 0.4rem 3rem 0.4rem 1rem;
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
		top: 0;
		right: 0;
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

	.answers {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.8rem;
	}

	.answers > :global(* + *) {
		border-top: 1px solid var(--separator);
	}

	.answers summary {
		display: flex;
		align-items: center;
		min-height: 2.75rem;
		color: var(--muted);
		font-weight: 600;
		cursor: pointer;
		overflow-wrap: anywhere;
	}

	.answers > details {
		padding-top: 0;
	}

	/* Cards on a card. */
	.answers :global(.examples),
	.answers :global(.table) {
		background: var(--ground);
	}
</style>
