<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { deserialize } from '$app/forms';
	import { afterNavigate } from '$app/navigation';
	import { page as here } from '$app/state';
	import Bubble from '#lib/components/Bubble.svelte';
	import Failure from '#lib/components/Failure.svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Onward from '#lib/components/Onward.svelte';
	import Page from '#lib/components/Page.svelte';
	import Sources from '#lib/components/Sources.svelte';
	import {
		Glossary,
		NOTE_NAMES,
		paragraphsOf,
		sentenceAt,
		withoutMarks,
		type Gloss,
		type Passage
	} from '#lib/reading.ts';
	import type { NoteSoFar, TextSoFar } from '#lib/server/reading/writer.ts';
	import type { PageProps } from './$types';
	import Answer from './Answer.svelte';
	import Passages from './Passages.svelte';
	import Sheet from './Sheet.svelte';

	let { data, form }: PageProps = $props();

	const { page } = $derived(data);
	const lang = $derived(data.learning.code);
	const events = $derived(`/reading/${data.id}/events`);

	/** What is being written: the text, the explanations of its words, an answer. */
	/** The address of an action, which has to stay on this page of the text. */
	const at = $derived(here.url.searchParams.get('page'));
	const to = (action: string) => (at ? `?page=${encodeURIComponent(at)}&/${action}` : `?/${action}`);

	let liveText = $state<TextSoFar | null>(null);
	let liveGlosses = $state<Gloss[] | null>(null);
	let liveNote = $state<NoteSoFar | null>(null);

	/** Started by a tap here, so that the page does not know of it yet. */
	let started = $state<{ id: string } | null>(null);
	const glossing = $derived(page?.glossing ?? started);

	/** Words that were asked for one by one, until the page is loaded again. */
	let lookedUp = $state<Gloss[]>([]);
	const glossary = $derived(
		new Glossary([...(page?.glosses ?? []), ...(liveGlosses ?? []), ...lookedUp])
	);

	let marked = $state<Passage | null>(null);
	const isWord = $derived(
		page?.paragraphs.some(({ tokens }) =>
			tokens.some(({ start, text }) => start === marked?.start && text === marked.text)
		) ?? false
	);
	const gloss = $derived.by(() => {
		if (!marked) return null;
		const found = glossary.find(marked.start, marked.text);
		return found && (isWord || found.text === marked.text) ? found : null;
	});
	/** The word, or the expression it is a part of. */
	const passage = $derived(
		marked && gloss && gloss.start <= marked.start && gloss.start + gloss.text.length > marked.start
			? { start: gloss.start, text: gloss.text }
			: marked
	);
	const sentence = $derived.by(() => {
		const paragraph = passage && page?.paragraphs.findLast(({ start }) => start <= passage.start);
		return paragraph ? sentenceAt(paragraph, passage.start, lang) : null;
	});
	const notes = $derived(
		page?.notes.filter(({ start, quote }) => start === passage?.start && quote === passage.text) ?? []
	);
	/** What was saved just now, as the page does not know all the passages one can mark. */
	const savedNow = new SvelteMap<string, string>();
	$effect(() => {
		if (form?.saved) savedNow.set(form.saved.term, form.saved.id);
	});
	const savedAs = (term: string) => page?.saved.get(term) ?? savedNow.get(term.replace(/\s+/g, ' '));
	const saved = $derived(
		passage && (savedAs(gloss?.base ?? '') ?? savedAs(withoutMarks(passage.text)))
	);

	let looking = $state(false);
	let lookError = $state('');
	let asked = 0;
	async function look(word: Passage) {
		const turn = ++asked;
		looking = true;
		lookError = '';
		const body = new FormData();
		body.set('page', String(page?.number));
		body.set('start', String(word.start));
		body.set('quote', word.text);
		const on = page?.body;
		let problem = 'There is no connection.';
		try {
			const response = await fetch('?/look', {
				method: 'POST',
				headers: { accept: 'application/json', 'x-sveltekit-action': 'true' },
				body
			});
			const result = deserialize(await response.text());
			// Its place says nothing on another page.
			if (page?.body !== on) return;
			if (result.type === 'success') {
				lookedUp.push(result.data?.gloss as Gloss);
				started = (result.data?.glossing as typeof started) ?? null;
			}
			problem =
				result.type === 'success'
					? ''
					: result.type === 'failure'
						? String(result.data?.lookError)
						: 'Something went wrong.';
		} catch {
			// Said below.
		}
		// Something else may have been tapped since.
		if (turn !== asked) return;
		looking = false;
		lookError = problem;
	}

	async function mark(next: Passage | null, toSheet = false) {
		if (next?.start === marked?.start && next?.text === marked?.text && !toSheet) return;
		marked = next;
		asked++;
		looking = false;
		lookError = '';
		form = null;
		if (!next) return;
		learnt();
		await tick();
		if (isWord && !gloss) void look(next);
		const sheet = document.querySelector<HTMLElement>('.sheet');
		if (toSheet) sheet?.querySelector<HTMLElement>('[data-head]')?.focus({ preventScroll: true });
	}

	/** The sheet must not cover what it is about. It grows with the answers. */
	function uncover() {
		// The page must not move under a finger that is still marking.
		if (!getSelection()?.isCollapsed) return;
		const passage = [...document.querySelectorAll('.text .marked')].map((one) => one.getBoundingClientRect());
		const sheet = document.querySelector<HTMLElement>('.sheet');
		const [first, last] = [passage[0], passage.at(-1)];
		// Next to the text it covers nothing, and what was scrolled away on purpose stays there.
		if (!first || !last || !sheet || first.right < sheet.getBoundingClientRect().left) return;
		if (last.bottom < 0 || first.top > innerHeight) return;
		const below = last.bottom + 20 - (innerHeight - sheet.offsetHeight);
		// Of a long passage, the beginning is what to see.
		const top = Math.min(below, first.top - 16);
		const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (top > 0) scrollBy({ top, behavior: isCalm ? 'auto' : 'smooth' });
	}

	/** Says what can be done with a text, until it has been done once on this device. */
	const LEARNT = 'words-can-be-tapped';
	let hasScript = $state(false);
	let isNew = $state(false);
	/** It keeps its room then, or the text would move under the finger. */
	let isLearnt = $state(false);
	onMount(() => {
		hasScript = true;
		try {
			isNew = !localStorage.getItem(LEARNT);
		} catch {
			// Without storage it is better to say nothing than to say it every time.
		}
	});
	function learnt() {
		if (!isNew) return;
		isLearnt = true;
		localStorage.setItem(LEARNT, 'yes');
	}

	/** For those who do not see the text appear. */
	let status = $state('');
	$effect(() => {
		if (data.writing) status = liveText?.isSearching ? 'Looking it up…' : 'Writing…';
		else untrack(() => (status = status && page ? 'The text is ready' : ''));
	});

	function close() {
		const hadFocus = document.activeElement?.closest('.sheet');
		void mark(null);
		getSelection()?.removeAllRanges();
		if (hadFocus) document.querySelector<HTMLElement>('.text [tabindex="0"]')?.focus();
	}

	afterNavigate(() => {
		void mark(null);
		if (isLearnt) isNew = false;
		lookedUp = [];
	});
	/** Once they are saved with the page, the ones from here are not needed. */
	$effect(() => {
		void page?.glosses;
		untrack(() => {
			if (page?.glossing) return;
			lookedUp = [];
			started = null;
		});
	});

	const isWriting = $derived(!page && data.writing);
	const title = $derived(
		data.title || liveText?.title || (data.writing?.kind === 'copy' ? 'Copying the text…' : 'Writing…')
	);
	const words = $derived(
		[
			...new Map(
				[...(page?.glosses ?? []), ...(liveGlosses ?? [])].map((one) => [one.base.toLowerCase(), one])
			).values()
		]
	);
	/** Opens by itself for whoever has asked for them. */
	let areWordsOpen = $state(untrack(() => Boolean(form?.words)));
	$effect(() => {
		if (form?.words) areWordsOpen = true;
	});
	const failedNote = $derived(
		form?.quote === undefined
			? null
			: {
					quote: form.quote,
					question: form.question ?? '',
					quoteError: form.quoteError,
					questionError: form.questionError
				}
	);
</script>

<svelte:head>
	<title>{data.title || 'New text'} – Tonguetied</title>
</svelte:head>

<svelte:window onkeydown={(event) => event.key === 'Escape' && marked && close()} />

<p class="visually-hidden" role="status">{status}</p>

<JobWatcher
	job={data.writing}
	url="{events}?of=text"
	onprogress={(progress: TextSoFar | null) => (liveText = progress)}
/>
{#if page}
	<JobWatcher
		job={glossing}
		refresh={false}
		url="{events}?of={page.number}"
		onprogress={(progress: Gloss[] | null) => (liveGlosses = progress)}
	/>
	<JobWatcher
		job={page.asking}
		url="{events}?of=note"
		onprogress={(progress: NoteSoFar | null) => (liveNote = progress)}
	/>
{/if}

<div class="reader">
<Page
	title={page || isWriting ? title : 'Not finished'}
	titleLang={page ? lang : undefined}
	back={{ href: '/reading', name: 'Reading' }}
	narrow
>
	{#snippet actions()}
		{#if page}
			<Menu label="This text">
				{#if data.isPlain || page.known.size}
					<Form action={to('marks')}>
						{#snippet children()}
							<button class="item" name="marks" value={data.isPlain ? 'on' : 'off'}>
								{data.isPlain ? 'Mark my words' : 'Don’t mark my words'}
							</button>
						{/snippet}
					</Form>
				{/if}
				{#if data.canBeEasier}
					<Form action={to('easier')}>
						{#snippet children(pending)}
							<button class="item">{pending ? 'Starting…' : 'Make it easier'}</button>
						{/snippet}
					</Form>
				{/if}
				<details>
					<summary class="item">Delete</summary>
					<Form action={to('delete')}>
						{#snippet children()}<button class="item danger">Delete for good</button>{/snippet}
					</Form>
				</details>
			</Menu>
		{/if}
	{/snippet}

	{#if !page}
		{#if data.writing}
			{#if data.about && !liveText}<p class="about" dir="auto">{data.about}</p>{/if}
			<div class="draft" {lang} dir={data.learning.rtl ? 'rtl' : 'ltr'} aria-busy="true">
				{#each paragraphsOf(liveText?.body ?? '', lang) as { start, text, turn } (start)}
					{#if turn}
						<p class={{ turn, other: turn.side }}>
							<span class="who">{text.slice(0, turn.name)}</span>
							<span class="said">{text.slice(turn.speech)}</span>
						</p>
					{:else}
						<p>{text}</p>
					{/if}
				{/each}
				<Bubble author="teacher" typing />
			</div>
			{#if liveText?.isSearching}<p class="muted">Looking it up…</p>{/if}
		{:else}
			<Failure reason={form?.textError ?? data.failure ?? 'It was interrupted.'}>
				{#if data.canRetry}
					<Form action={to('again')}>
						{#snippet children()}<button class="button">Try again</button>{/snippet}
					</Form>
				{:else}
					<a class="button" href="/reading/own">Another file</a>
				{/if}
				<Form action={to('delete')}>
					{#snippet children()}<button class="button quiet">Delete</button>{/snippet}
				</Form>
			</Failure>
		{/if}
	{:else}
		{#if isNew}<p class={{ muted: true, learnt: isLearnt }}>Tap a word or mark a phrase.</p>{/if}
		<Passages
			body={page.body}
			paragraphs={page.paragraphs}
			{lang}
			rtl={data.learning.rtl}
			known={data.isPlain ? new Map() : page.known}
			levels={page.levels}
			marked={passage}
			{sentence}
			onmark={mark}
		/>

		{#if page.number === page.pages}<Sources sources={data.sources} />{/if}

		<!-- The page that was loaded last is the one to go on with, so none is loaded ahead. -->
		<nav aria-label="Pages" data-sveltekit-preload-data="false">
			{#if page.number > 1}
				<a class="button quiet" href="/reading/{data.id}?page={page.number - 1}" rel="prev">Back</a>
			{/if}
			{#if page.pages > 1}<span>{page.number} of {page.pages}</span>{/if}
			{#if page.number < page.pages}
				<a class="button" href="/reading/{data.id}?page={page.number + 1}" rel="next">Next page</a>
			{:else if !data.isFinished}
				<Form action={to('finish')}>
					{#snippet children()}<button class="button">Done</button>{/snippet}
				</Form>
			{/if}
		</nav>
		{#if data.isFinished && page.number === page.pages}
			{const more = $derived(data.more)}
			<section class="ending" aria-labelledby="ending-title">
				<h2 id="ending-title" tabindex="-1" data-next>Done</h2>
				<Onward next={data.next}>
					{#if more}
						<Form action="/reading?/start">
							{#snippet children(pending)}
								<input type="hidden" name="unit" value={more.unit} />
								<input type="hidden" name="about" value={more.about} />
								<button class="button quiet">{pending ? 'Starting…' : 'One more'}</button>
							{/snippet}
						</Form>
					{/if}
				</Onward>
			</section>
		{/if}

		{#if form?.textError}<p class="error" role="alert">{form.textError}</p>{/if}
		<div class="more">
			{#if form?.saveError && !marked}<p class="error" role="alert">{form.saveError}</p>{/if}
			{#if !page.isExplained && !glossing}
				<Form action={to('words')}>
					{#snippet children(pending)}
						<input type="hidden" name="page" value={page.number} />
						<button class="button quiet ask">{pending ? 'Starting…' : 'Words on this page'}</button>
					{/snippet}
				</Form>
				{#if form?.wordsError ?? page.glossFailure}
					<p class="error" role="alert">{form?.wordsError ?? page.glossFailure}</p>
				{/if}
			{:else if words.length || glossing}
				<details bind:open={areWordsOpen}>
					<summary class="button quiet" data-next>Words on this page</summary>
					{#if glossing}
						<p class="muted">Looking them up…</p>
						<noscript><a class="link" href="/reading/{data.id}?page={page.number}">Show the words</a></noscript>
					{/if}
					<ul class="rows">
						{#each words as { base, meaning, start } (base)}
							<li>
								<b {lang} dir="auto">{base}</b>
								<span lang={data.native} dir="auto">{meaning}</span>
								{#if page.saved.has(base)}
									<a class="small" href="/words/{page.saved.get(base)}">Saved</a>
								{:else}
									<Form action={to('save')}>
										{#snippet children(pending)}
											<input type="hidden" name="page" value={page.number} />
											<input type="hidden" name="start" value={start} />
											<input type="hidden" name="meaning" value={meaning} />
											<button class="link small" name="term" value={base}>
												{pending ? 'Saving…' : 'Save'}<span class="visually-hidden">: {base}</span>
											</button>
										{/snippet}
									</Form>
								{/if}
							</li>
						{/each}
					</ul>
				</details>
			{/if}

			<!-- With a script the passage is marked in the text. -->
			{#if !hasScript}
			<details open={Boolean(failedNote)}>
				<summary class="button quiet">Ask about a passage</summary>
				<Form action={to('note')} reset>
					{#snippet children(pending)}
						<input type="hidden" name="page" value={page.number} />
						<Field
							name="quote"
							label="Word or passage"
							value={failedNote?.quote ?? ''}
							error={failedNote?.quoteError}
							{lang}
							autocomplete="off"
						/>
						<Field
							name="question"
							label="Your question"
							value={failedNote?.question}
							error={failedNote?.questionError}
							autocomplete="off"
							required={false}
						/>
						<div class="buttons">
							<button class="button" name="kind" value="question">{pending ? 'Asking…' : 'Ask'}</button>
							{#each Object.entries(NOTE_NAMES) as [kind, name] (kind)}
								<button class="link" name="kind" value={kind}>{name}</button>
							{/each}
						</div>
					{/snippet}
				</Form>
			</details>
			{/if}

			{#if page.notes.length}
				<section aria-labelledby="notes-title">
					<h2 id="notes-title">Notes</h2>
					{#each page.notes as note (note.id)}
						<details class="note" open={!note.answer && !marked}>
							<summary>
								<q {lang} dir="auto">{withoutMarks(note.quote)}</q>
								<span dir="auto">{note.question || NOTE_NAMES[note.kind as 'explain']}</span>
							</summary>
							<Answer
						{to}
								{note}
								page={page.number}
								live={liveNote}
								asking={Boolean(page.asking)}
								failure={page.failure}
								{lang}
								explainedIn={data.explainedIn}
							/>
						</details>
					{/each}
				</section>
			{/if}

		</div>
	{/if}
</Page>

{#if page && passage}
	<Sheet
		{to}
		page={page.number}
		{passage}
		{gloss}
		{looking}
		{lookError}
		saved={saved || undefined}
		level={page.levels.get(saved ?? '') ?? 'saved'}
		saveError={form?.saveError}
		{notes}
		live={liveNote}
		asking={Boolean(page.asking)}
		failure={page.failure}
		failed={failedNote}
		{lang}
		native={data.native}
		explainedIn={data.explainedIn}
		onwiden={sentence && sentence.text.length > passage.text.length && sentence.text !== marked?.text
			? () => mark(sentence, true)
			: null}
		onretry={() => marked && look(marked)}
		onresize={uncover}
		onclose={close}
	/>
	<div class="room" aria-hidden="true"></div>
{/if}
</div>

<style>
	/* Where there is room, the panel has a column of its own, so that the text stays where it is. */
	@media (min-width: 72rem) {
		.reader {
			display: grid;
			grid-template-columns: minmax(0, 1fr) 21rem;
			width: min(100%, 64rem + 2 * var(--gutter));
			margin-inline: auto;
			padding-right: var(--gutter);
		}

		.reader :global(main) {
			margin-inline: 0;
			padding-right: 2rem;
		}
	}

	.learnt {
		visibility: hidden;
	}

	.ending {
		display: grid;
		gap: 0.75rem;
	}

	.ending h2 {
		margin: 0;
	}

	nav:not(:has(*)) {
		display: none;
	}

	.about {
		color: var(--muted);
		overflow-wrap: anywhere;
	}

	/* As in Passages.svelte. */
	.draft {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1em;
		max-width: 38rem;
		font-size: clamp(1.2rem, 0.8rem + 0.5vw, 1.3rem);
		line-height: 1.7;
		overflow-wrap: anywhere;
	}

	.draft > p:not(.turn),
	.draft .said {
		white-space: pre-line;
	}

	.draft .said {
		line-height: 1.55;
	}

	nav {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
	}

	nav span {
		color: var(--muted);
	}

	.more {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
	}

	.more:not(:has(*)) {
		display: none;
	}

	.ask {
		justify-self: start;
	}

	details[open] > .button {
		margin-bottom: 0.9rem;
	}

	li {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.9rem;
		padding: 0.4rem clamp(1.1rem, 4vw, 1.5rem);
		overflow-wrap: anywhere;
	}

	li > span {
		flex: 1 1 8rem;
		color: var(--muted);
	}

	.small {
		font-size: 0.95rem;
	}

	li a {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
	}

	h2 {
		margin-block: 0.75rem;
	}

	.note {
		padding-inline: clamp(1.1rem, 4vw, 1.5rem);
		background: var(--surface);
	}

	.note:first-of-type {
		border-radius: 1.3rem 1.3rem 0 0;
	}

	.note:last-of-type {
		border-radius: 0 0 1.3rem 0.3rem;
	}

	.note:only-of-type {
		border-radius: var(--bubble);
	}

	.note + .note {
		border-top: 1px solid var(--separator);
	}

	.note summary {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.75rem;
		padding-block: 0.8rem;
		overflow-wrap: anywhere;
	}

	.note summary:hover {
		text-decoration: underline;
	}

	.note summary span {
		color: var(--muted);
	}

	.note[open] {
		padding-bottom: 0.9rem;
	}

	q {
		display: -webkit-box;
		overflow: hidden;
		font-weight: 600;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}

	/* So that the end of the text can be scrolled out from under the sheet. */
	.room {
		height: 55svh;
	}

	@media (min-width: 72rem) {
		.room {
			display: none;
		}
	}
</style>
