<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { deserialize } from '$app/forms';
	import { afterNavigate } from '$app/navigation';
	import { page as here } from '$app/state';
	import Bubble from '#lib/components/Bubble.svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Page from '#lib/components/Page.svelte';
	import { Glossary, NOTE_NAMES, sentenceAt, withoutMarks, type Gloss, type Passage } from '#lib/reading.ts';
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
			if (result.type === 'success') lookedUp.push(result.data?.gloss as Gloss);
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
		if (!first || !last || !sheet || first.right < sheet.offsetLeft) return;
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
		isNew = false;
		localStorage.setItem(LEARNT, 'yes');
	}

	/** For those who do not see the text appear. */
	let status = $state('');
	$effect(() => {
		if (data.writing) status = 'Writing…';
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
		lookedUp = [];
	});
	/** Once they are saved with the page, the ones from here are not needed. */
	$effect(() => {
		void page?.glosses;
		untrack(() => {
			if (!page?.glossing) lookedUp = [];
		});
	});

	const isWriting = $derived(!page && data.writing);
	const title = $derived(
		data.title || liveText?.title || (data.writing?.kind === 'copy' ? 'Copying the text…' : 'Writing…')
	);
	const words = $derived(
		[...new Map(page?.glosses.map((gloss) => [gloss.base.toLowerCase(), gloss])).values()]
	);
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
		job={page.glossing}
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
<Page title={page || isWriting ? title : 'Not finished'} back={{ href: '/reading', name: 'Reading' }}>
	{#if !page}
		{#if data.writing}
			{#if data.about && !liveText}<p class="about" dir="auto">{data.about}</p>{/if}
			<div class="draft" {lang} dir={data.learning.rtl ? 'rtl' : 'ltr'} aria-busy="true">
				{#each liveText?.body.split('\n\n') ?? [] as paragraph, index (index)}
					<p>{paragraph.replace(/^#+\s*/, '')}</p>
				{/each}
				<Bubble author="teacher" typing />
			</div>
		{:else}
			<p class="error" role="alert">
				{form?.textError ?? data.failure ?? 'It was interrupted.'}
			</p>
			<div class="buttons">
				{#if data.canRetry}
					<Form action={to('again')}>
						{#snippet children()}<button class="button">Try again</button>{/snippet}
					</Form>
				{:else}
					<a class="button" href="/reading/new">Another file</a>
				{/if}
				<Form action={to('delete')}>
					{#snippet children()}<button class="link">Delete</button>{/snippet}
				</Form>
			</div>
		{/if}
	{:else}
		<Passages
			body={page.body}
			paragraphs={page.paragraphs}
			{lang}
			rtl={data.learning.rtl}
			known={page.known}
			marked={passage}
			onmark={mark}
		/>

		{#if page.pages > 1}
			<!-- Every page has its words explained, so none is loaded before it is asked for. -->
			<nav aria-label="Pages" data-sveltekit-preload-data="false">
				{#if page.number > 1}
					<a class="link" href="/reading/{data.id}?page={page.number - 1}" rel="prev">Back</a>
				{/if}
				<span>{page.number} of {page.pages}</span>
				{#if page.number < page.pages}
					<a class="button" href="/reading/{data.id}?page={page.number + 1}" rel="next">Next page</a>
				{/if}
			</nav>
		{/if}

		<div class="more">
			{#if page.glossing}
				<noscript><a class="link" href="/reading/{data.id}?page={page.number}">Show the words</a></noscript>
			{/if}
			{#if form?.saveError && !marked}<p class="error" role="alert">{form.saveError}</p>{/if}
			{#if words.length}
				<details>
					<summary class="link">Words on this page</summary>
					<ul>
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
				<summary class="link">Ask about a passage</summary>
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
							value={failedNote?.question ?? ''}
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

			{#if form?.textError}<p class="error" role="alert">{form.textError}</p>{/if}
			<div class="buttons">
				{#if data.canBeEasier}
					<Form action={to('easier')}>
						{#snippet children(pending)}
							<button class="link">{pending ? 'Starting…' : 'Make it easier'}</button>
						{/snippet}
					</Form>
				{/if}
				<details>
					<summary class="link">Delete</summary>
					<Form action={to('delete')}>
						{#snippet children()}<button class="button">Delete for good</button>{/snippet}
					</Form>
				</details>
			</div>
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
{:else if page && isNew}
	<p class="hint">Tap a word or mark a phrase.</p>
{/if}
</div>

<style>
	/* The column of the text. Where the panel does not fit next to it, it moves to the left. */
	.reader {
		--start: calc(max(0px, (100vw - 52rem) / 2) + var(--gutter));

		display: contents;
	}

	@media (min-width: 66rem) {
		.reader {
			--start: min((100vw - 52rem) / 2 + var(--gutter), 100vw - 62.5rem);
		}

		.reader :global(main) {
			margin-inline-start: calc(var(--start) - var(--gutter));
		}
	}

	p,
	h2 {
		margin: 0;
	}

	.about {
		color: var(--muted);
		overflow-wrap: anywhere;
	}

	.hint {
		position: fixed;
		inset: auto auto calc(1.25rem + env(safe-area-inset-bottom)) var(--start);
		padding: 0.7rem 1.1rem;
		border-radius: 1.4rem 1.4rem 1.4rem 0.3rem;
		background: var(--raised);
		box-shadow: 0 0 2rem #000b;
		font-weight: 600;
		pointer-events: none;
	}

	.error {
		color: var(--error);
	}

	.draft {
		display: grid;
		gap: 1.1em;
		max-width: 38rem;
		font-size: 1.2rem;
		line-height: 1.75;
		overflow-wrap: anywhere;
		white-space: pre-line;
	}

	nav,
	.buttons {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.5rem;
	}

	nav {
		max-width: 38rem;
	}

	nav span {
		color: var(--muted);
	}

	nav [rel='next'] {
		margin-inline-start: auto;
	}

	.more {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
		max-width: 38rem;
		padding-top: 1.25rem;
		border-top: 1px solid var(--separator);
	}

	summary {
		list-style: none;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	details[open] > summary {
		margin-bottom: 0.5rem;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.9rem;
		padding-block: 0.3rem;
		border-top: 1px solid var(--separator);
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
		margin-block: 1rem 0.5rem;
		font: 650 1.25rem / 1.3 var(--display);
	}

	.note {
		border-top: 1px solid var(--separator);
	}

	.note summary {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.75rem;
		padding-block: 0.7rem;
		cursor: pointer;
		overflow-wrap: anywhere;
	}

	.note summary:hover {
		text-decoration: underline;
	}

	.note summary span {
		color: var(--muted);
	}

	.note[open] {
		padding-bottom: 0.75rem;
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

	@media (min-width: 66rem) {
		.room {
			display: none;
		}
	}
</style>
