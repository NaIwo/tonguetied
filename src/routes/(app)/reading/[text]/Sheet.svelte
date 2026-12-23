<script lang="ts">
	// What is known about the marked passage, and everything that can be done with it. On a phone it
	// comes up from the bottom; where there is room, it lies next to the text.
	import type { ComponentProps } from 'svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Level from '#lib/components/Level.svelte';
	import Speak from '#lib/components/Speak.svelte';
	import {
		NOTE_NAMES,
		QUESTION_MAX,
		withoutMarks,
		type Gloss,
		type NoteKind,
		type Passage
	} from '#lib/reading.ts';
	import type { NoteSoFar } from '#lib/server/reading/writer.ts';
	import { LEVEL_NAMES, TERM_MAX, type WordLevel } from '#lib/words.ts';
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
		level: WordLevel;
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
		level,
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
				<div class="said">
					<p class="term" {lang} dir="auto" tabindex="-1" data-head>{gloss.base}</p>
					<Speak text={gloss.base} language={lang} />
				</div>
				<p lang={native} dir="auto">{gloss.meaning}</p>
				{#if gloss.note || isOtherForm}
					<p class="form">
						{#if isOtherForm}
							<span {lang} dir="auto">{gloss.text}</span>{gloss.note ? ': ' : ''}
						{/if}<span lang={native}>{gloss.note}</span>
					</p>
				{/if}
			{:else}
				<div class="said">
					<p class={quote.length > 40 ? 'passage' : 'term'} {lang} dir="auto" tabindex="-1" data-head>
						{quote}
					</p>
					<Speak text={quote} language={lang} />
				</div>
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
					<span class={{ name: level !== 'saved' }}>{LEVEL_NAMES[level]}</span>
					{#if level === 'saved'}<Icon name="check" />{:else}<Level {level} decorative />{/if}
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
			<button type="button" class="round" aria-label="Close" onclick={onclose}>
				<Icon name="close" />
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
						value={failed?.question}
						maxlength={QUESTION_MAX}
						autocomplete="off"
						enterkeyhint="send"
						aria-invalid={failed?.questionError ? 'true' : undefined}
						aria-describedby={failed?.questionError ? 'question-error' : undefined}
					/>
					<button
						class="round send"
						name="kind"
						value="question"
						aria-label="Ask"
						aria-disabled={isBusy}
						{onclick}
					>
						<Icon name="send" />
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
		inset: auto 0 0 var(--side);
		z-index: 4;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 0.8rem;
		max-width: 44rem;
		max-height: 62svh;
		margin-inline: auto;
		padding: 0 var(--gutter) calc(1rem + env(safe-area-inset-bottom));
		overflow-y: auto;
		overscroll-behavior: contain;
		border-radius: 1.6rem 1.6rem 0 0;
		background: var(--surface);
		box-shadow: 0 0 2.5rem #000b;
		animation: arrive 0.16s ease-out;
	}

	@media (min-width: 72rem) {
		.sheet {
			position: sticky;
			inset: 1.5rem auto auto;
			align-self: start;
			width: 21rem;
			max-height: calc(100svh - 3rem);
			margin-top: 1.5rem;
			padding-inline: 1.25rem;
			border-radius: var(--bubble-large);
			box-shadow: none;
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
		margin-right: -0.6rem;
	}

	.head {
		display: grid;
		gap: 0.15rem;
		min-width: 0;
	}

	p {
		overflow-wrap: anywhere;
	}

	.term {
		font: 650 1.4rem / 1.3 var(--display);
	}

	.said {
		display: flex;
		align-items: start;
		gap: 0.25rem;
	}

	/* As high as the button, but only one line of it. */
	.said :global(button) {
		margin-block: -0.45rem;
	}

	.passage {
		display: -webkit-box;
		overflow: hidden;
		font-weight: 550;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
	}

	.form {
		color: var(--muted);
		font-size: 0.95rem;
	}

	.small {
		min-height: 2rem;
		font-size: 0.95rem;
	}

	.asks,
	.own {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.own .chip {
		white-space: nowrap;
	}

	/* The three fit next to each other on the smallest phone, unless the letters are very large. */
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

	.main {
		background: var(--accent);
		color: var(--on-accent);
	}

	.chip.done {
		padding-inline: 0;
		background: none;
		color: var(--text);
	}

	/* The dots say it, too, and what the word is needs the room more. */
	@media (max-width: 23rem) {
		.name {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
	}

	.done :global(svg) {
		color: var(--success);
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
		min-height: 2.75rem;
		padding: 0.3rem 3rem 0.3rem 1rem;
		border-radius: 1.5rem;
	}

	.send {
		position: absolute;
		top: 0;
		right: 0;
		color: var(--accent);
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
