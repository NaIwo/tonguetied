<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { deserialize } from '$app/forms';
	import { afterNavigate, goto } from '$app/navigation';
	import { page as here } from '$app/state';
	import Bubble from '#lib/components/Bubble.svelte';
	import Dock from '#lib/components/Dock.svelte';
	import Failure from '#lib/components/Failure.svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Meanwhile from '#lib/components/Meanwhile.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import NewHere from '#lib/components/NewHere.svelte';
	import Onward from '#lib/components/Onward.svelte';
	import Page from '#lib/components/Page.svelte';
	import Sources from '#lib/components/Sources.svelte';
	import Speed from '#lib/components/Speed.svelte';
	import TalkAbout from '#lib/components/TalkAbout.svelte';
	import Wait from '#lib/components/Wait.svelte';
	import { bringIntoView, scrollGently } from '#lib/in-view.ts';
	import {
		Glossary,
		NOTE_NAMES,
		opensLikeABook,
		paragraphsOf,
		sentenceAt,
		toldAt,
		toldIn,
		withoutMarks,
		type Gloss,
		type Passage
	} from '#lib/reading.ts';
	import type { NoteSoFar, TextSoFar } from '#lib/server/reading/writer.ts';
	import { speakable, type Spoken } from '#lib/speech.ts';
	import { Tape } from '#lib/tape.svelte.ts';
	import { player } from '#lib/voice.svelte.ts';
	import { TERM_MAX } from '#lib/words.ts';
	import type { PageProps } from './$types';
	import Answer from './Answer.svelte';
	import Paper from './Paper.svelte';
	import Passages from './Passages.svelte';
	import Sheet from './Sheet.svelte';
	import Words from './Words.svelte';

	let { data, form }: PageProps = $props();

	const { page } = $derived(data);
	const lang = $derived(data.learning.code);
	const events = $derived(`/reading/${data.id}/events`);

	/** The address of an action, which has to stay on this page of the text. */
	const at = $derived(here.url.searchParams.get('page'));
	const to = (action: string) => (at ? `?page=${encodeURIComponent(at)}&/${action}` : `?/${action}`);

	/** What is being written: the text, the explanations of its words, an answer. */
	let liveText = $state<TextSoFar | null>(null);
	let liveGlosses = $state<Gloss[] | null>(null);
	let liveNote = $state<NoteSoFar | null>(null);

	const glossing = $derived(page?.glossing ?? null);

	/** Words that were asked for one by one, until the page is loaded again. */
	let lookedUp = $state<Gloss[]>([]);
	/** What is new to a beginner on this page. A phrase of several new words is there once. */
	const newHere = $derived.by(() => {
		const all = data.newHere.map(({ start, text }) => {
			const gloss = glossary.find(start, text);
			return gloss ? { text: gloss.text, means: gloss.meaning } : { text, means: '' };
		});
		return all.filter(({ text }, index) => all.findIndex((one) => one.text === text) === index);
	});
	const glossary = $derived(
		new Glossary([...(page?.glosses ?? []), ...(liveGlosses ?? []), ...lookedUp])
	);

	let marked = $state<Passage | null>(null);
	const countIn = (passage: Passage) =>
		page?.paragraphs
			.flatMap(({ tokens }) => tokens)
			.filter(
				({ start, isWord }) => isWord && start >= passage.start && start < passage.start + passage.text.length
			).length ?? 0;
	const isWord = $derived(marked !== null && countIn(marked) === 1);
	/** A few words are explained at once. What is longer is there to be asked about. */
	const FEW = 3;
	const isShort = $derived(marked !== null && marked.text.length <= TERM_MAX && countIn(marked) <= FEW);
	const gloss = $derived.by(() => {
		if (!marked) return null;
		const found = glossary.find(marked.start, marked.text);
		if (!found) return null;
		const isAround =
			found.start <= marked.start &&
			found.start + found.text.length >= marked.start + marked.text.length;
		return isWord || isAround || found.text === marked.text ? found : null;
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

	/** The base form of every word of the page that is explained, by where it stands. */
	const bases = $derived(
		new Map(
			page?.paragraphs.flatMap(({ tokens }) =>
				tokens.flatMap(({ start, text, isWord }) => {
					const base = isWord && glossary.find(start, text)?.base;
					return base ? [[start, base.toLowerCase()] as const] : [];
				})
			)
		)
	);
	/** One of them, pointed at in the text or in the list beside it. */
	let pointed = $state<string | null>(null);
	/** On a phone the list only comes when it is asked for. */
	let isListOpen = $state(false);
	let opener = $state<HTMLElement>();
	function closeList() {
		isListOpen = false;
		opener?.focus();
	}
	async function pick({ start, text }: Gloss) {
		isListOpen = false;
		pointed = null;
		await mark({ start, text }, true);
		// Next to the text the panel covers nothing.
		const above = matchMedia('(min-width: 72rem)').matches ? '.dock' : '.sheet';
		bringIntoView([...document.querySelectorAll('.text .marked')], { isWanted: true, above });
	}

	const tape = new Tape();
	/** What is read aloud of the page. */
	// Every form sent brings the same page again, which must not stop anything, nor count its lines anew.
	const body = $derived(page && `${page.number} ${page.body}`);
	const told = $derived(
		body ? untrack(() => (page ? toldIn(page.paragraphs, data.speakers, lang, page.tones) : [])) : []
	);
	$effect(() => {
		if (body) untrack(() => tape.change(told.map(({ text, voice, tone, toneAt }) => ({ text, voice, tone, toneAt, language: lang }))));
	});
	$effect(() => tape.follow());
	$effect(() => () => tape.stop());
	tape.onend = async () => {
		if (!page || page.number >= page.pages) return;
		tape.expect();
		// Whoever has the focus on Pause needs it there.
		const next = `/reading/${data.id}?page=${page.number + 1}`;
		await goto(next, { reset: false });
		// They may have gone somewhere else meanwhile.
		if (here.url.pathname + here.url.search === next) scrollTo(0, 0);
	};
	// Several people with one voice are no riddle here, as the names can be read.
	const hasVoices = $derived(player.can(lang, new Set(told.map(({ voice }) => voice)).size));
	const canHear = $derived(hasVoices || player.can(lang));
	$effect(() => {
		if (canHear && !hasVoices) untrack(() => tape.useStandIn(false));
	});
	/** The browser takes a moment to say which voices it has. */
	let isSure = $state(false);
	onMount(() => {
		const timer = setTimeout(() => (isSure = true), 800);
		return () => clearTimeout(timer);
	});
	/** Nothing but the passage, each sentence in the voice it has on the page. As text, so that the same stays the same. */
	const spokenThere = $derived.by(() => {
		if (!passage) return '[]';
		const end = passage.start + passage.text.length;
		return JSON.stringify(
			told.flatMap(({ start, text, voice, tone, toneAt }) => {
				const part = text.slice(Math.max(0, passage.start - start), Math.max(0, end - start));
				// A whole sentence is the one that may have been bought already. A word is there to be copied.
				const how = part === text ? { tone, toneAt } : {};
				return speakable(part) ? [{ text: part.trim(), voice, language: lang, ...how }] : [];
			})
		);
	});
	const spoken = $derived(JSON.parse(spokenThere) as Spoken[]);
	/** From the sentence that a passage begins in. */
	function listenFrom({ start }: Passage) {
		void mark(null);
		tape.from(toldAt(told, start));
	}

	let looking = $state(false);
	let lookError = $state('');
	let asked = 0;
	/** How long the marking has to rest before it is what they want. */
	const REST = 700;
	async function untilStill() {
		let movedAt = performance.now();
		const onmove = () => (movedAt = performance.now());
		document.addEventListener('selectionchange', onmove);
		for (let left = REST; left > 0; left = movedAt + REST - performance.now())
			await new Promise((resolve) => setTimeout(resolve, left));
		document.removeEventListener('selectionchange', onmove);
	}
	async function look(word: Passage) {
		const turn = ++asked;
		looking = true;
		lookError = '';
		if (!getSelection()?.isCollapsed) {
			await untilStill();
			if (turn !== asked) return;
		}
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
				const hadFocus = document.activeElement?.matches('[data-head]');
				lookedUp.push(result.data?.gloss as Gloss);
				// What it says now is another element.
				if (hadFocus && turn === asked)
					void tick().then(() => document.querySelector<HTMLElement>('[data-head]')?.focus({ preventScroll: true }));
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
		tape.pause();
		learnt();
		await tick();
		if (isShort && !gloss) void look(next);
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
		if (top > 0) scrollGently(top);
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
		if (data.writing) status = liveText?.isSearching ? 'Looking it up…' : liveText?.body ? 'Writing…' : '';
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
		});
	});

	const draft = $derived(paragraphsOf(liveText?.body ?? '', lang));
	const isWriting = $derived(!page && data.writing);
	const title = $derived(
		data.title || liveText?.title || 'New text'
	);
	/** Every one where it stands first. */
	const words = $derived.by(() => {
		const first = new Map<string, Gloss>();
		for (const one of [...(page?.glosses ?? []), ...(liveGlosses ?? []), ...lookedUp]) {
			const key = one.base.toLowerCase();
			if (one.start < (first.get(key)?.start ?? Infinity)) first.set(key, one);
		}
		return [...first.values()].toSorted((a, b) => a.start - b.start);
	});

	/** What there is to do next is below the text, where nobody would look for it. */
	let ending = $state<HTMLElement>();
	const isOver = $derived(data.isFinished && page?.number === page?.pages);
	let wasOpen = '';
	$effect(() => {
		if (!isOver) wasOpen = data.id;
		else if (ending) {
			if (wasOpen === data.id) bringIntoView([ending], { isWanted: true });
			wasOpen = '';
		}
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
	back={{ href: '/reading', name: 'Read' }}
	narrow
	filled={page !== null}
	untitled={page !== null || (Boolean(data.writing) && draft.length > 0)}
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

	{#if data.making && !draft.length}
		<Wait what={data.writing?.kind === 'copy' ? 'copying your text' : 'a text'} making={data.making} back={{ href: '/reading', name: 'Read' }} />
	{/if}
	{#key `${data.id} ${page?.number ?? 1}`}<Meanwhile waiting={Boolean(isWriting) && !draft.length} />{/key}

	{#if !page}
		{#if data.writing && draft.length}
			<Paper {title} titleLang={liveText?.title ? lang : undefined} character={data.character} isOpen>
			{#if data.about}<p class="about" dir="auto">{data.about}</p>{/if}
			<div class={['draft', { opening: opensLikeABook(draft) }]} {lang} dir={data.learning.rtl ? 'rtl' : 'ltr'} aria-busy="true">
				{#each draft as { start, text, turn, tokens } (start)}
					{#if turn}
						<p class={{ turn, other: turn.side }}>
							<span class="who">{text.slice(0, turn.name)}</span>
							<span class="said">{text.slice(turn.speech)}</span>
						</p>
					{:else}
						<p>{#each tokens as token (token.start)}<span class={{ spoken: token.isSaid }}>{token.text}</span>{/each}</p>
					{/if}
				{/each}
				<Bubble author="teacher" typing />
			</div>
			{#if liveText?.isSearching}<p class="muted">Looking it up…</p>{/if}
			</Paper>
		{:else if !data.writing}
			<Failure reason={form?.error ?? data.failure ?? ''}>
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
		{#snippet hint()}
			{#if isNew}<p class={{ hint: true, learnt: isLearnt }}>Tap a word or mark a phrase.</p>{/if}
		{/snippet}
		<Paper
			{hint}
			title={data.title}
			titleLang={lang}
			character={data.character}
			isReading={tape.isOn}
			number={page.number}
			pages={page.pages}
		>
		{#if data.about && page.number === 1}<p class="about" dir="auto">{data.about}</p>{/if}
		{#if data.isBrought && page.number === 1 && (data.sources.length || data.canBeEasier)}
			<div class="origin">
				<Sources sources={data.sources} />
				{#if data.canBeEasier}
					<Form action={to('easier')}>
						{#snippet children(pending)}
							<button class="button quiet">{pending ? 'Starting…' : 'Make it easier'}</button>
						{/snippet}
					</Form>
				{/if}
			</div>
		{/if}
		{#key page.number}<NewHere items={newHere} isComing={Boolean(glossing)} learning={lang} native={data.native} />{/key}
		<Passages
			body={page.body}
			paragraphs={page.paragraphs}
			{lang}
			opens={page.number === 1 && opensLikeABook(page.paragraphs)}
			rtl={data.learning.rtl}
			known={data.isPlain ? new Map() : page.known}
			levels={page.levels}
			marked={passage}
			{sentence}
			told={(tape.isOn && told[tape.at]) || null}
			isPointed={(start) => pointed !== null && bases.get(start) === pointed}
			onpoint={(start) => (pointed = start === null ? null : (bases.get(start) ?? null))}
			onmark={mark}
		/>

		{#if !data.isBrought && page.number === page.pages}<Sources sources={data.sources} />{/if}
		</Paper>

		{#if isOver}
			{const more = $derived(data.more)}
			<section class="ending" aria-labelledby="ending-title" bind:this={ending}>
				<h2 id="ending-title" tabindex="-1" data-next>Done</h2>
				<Onward next={data.next}>
					<TalkAbout kind="text" id={data.id} />
					{#if more}
						<Form action="/reading?/start">
							{#snippet children(pending, choice)}
								{#each more.fields as [name, value] (name)}<input type="hidden" {name} {value} />{/each}
								<div class="buttons">
									{#if more.isStory}
										<button class="button quiet" name="after" value={data.id}>
											{pending && choice === data.id ? 'Starting…' : 'What happens next'}
										</button>
									{/if}
									{#if !more.isStory || !data.voice.canTalk}
										<button class="button quiet">{pending && choice === null ? 'Starting…' : 'One more'}</button>
									{/if}
								</div>
							{/snippet}
						</Form>
					{/if}
				</Onward>
			</section>
		{/if}

		{#if form?.textError}<p class="error" role="alert">{form.textError}</p>{/if}
		<div class="more">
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

		<Dock
			{tape}
			title={data.title}
			speakers={told.map(({ speaker }) => speaker)}
			usual={data.voice.speed}
			quiet={isOver}
			canPlay={told.length > 0 && (canHear || !isSure)}
		>
			{#snippet before()}
				{#snippet label()}
					<Icon name="words" /><span class={{ 'visually-hidden': tape.isOn }}>Words</span>
				{/snippet}
				<div class="on-phone">
					<a
						class="chip"
						href="#words"
						bind:this={opener}
						onclick={(event) => {
							event.preventDefault();
							isListOpen = true;
						}}>{@render label()}</a
					>
				</div>
				{#if tape.state !== 'idle'}<div class="beside-text"><Speed {tape} usual={data.voice.speed} /></div>{/if}
			{/snippet}
			{#snippet after()}
				{#if tape.isOn}<div class="on-phone"><Speed {tape} usual={data.voice.speed} /></div>{/if}
				<!-- The page that was loaded last is the one to go on with, so none is loaded ahead. -->
				<nav class={{ away: tape.isOn }} aria-label="Pages" data-sveltekit-preload-data="false">
					{#if page.number > 1}
						<a class="round" href="/reading/{data.id}?page={page.number - 1}" rel="prev" aria-label="Back">
							<Icon name="back" />
						</a>
					{/if}
					{#if page.pages > 1}
						<span class="visually-hidden">{page.number} of {page.pages}</span>
						<span class={{ last: page.number === page.pages && !data.isFinished }} aria-hidden="true"
							>{page.number}<i>/</i>{page.pages}</span
						>
					{/if}
					{#if page.number < page.pages}
						<a class="round" href="/reading/{data.id}?page={page.number + 1}" rel="next" aria-label="Next page">
							<Icon name="next" />
						</a>
					{:else if !data.isFinished}
						<Form action={to('finish')}>
							{#snippet children()}<button class="chip">Done</button>{/snippet}
						</Form>
					{/if}
				</nav>
			{/snippet}
		</Dock>
	{/if}
</Page>

{#if page}
	<Words
		{to}
		page={page.number}
		{words}
		savedAs={(base) => {
			const id = savedAs(base);
			return id ? { id, level: page.levels.get(id) ?? 'saved' } : null;
		}}
		saveError={marked ? undefined : form?.saveError}
		isComing={Boolean(glossing)}
		isMissing={!page.isExplained && !glossing}
		error={form?.wordsError ?? page.glossFailure}
		{pointed}
		onpoint={(base) => (pointed = base)}
		onpick={pick}
		isOpen={isListOpen}
		hidden={passage !== null}
		onclose={closeList}
		{lang}
		native={data.native}
		{hasScript}
	/>
{/if}

{#if page && passage}
	<Sheet
		{to}
		page={page.number}
		{passage}
		{gloss}
		{spoken}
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
		onlisten={canHear && told.length ? () => listenFrom(passage) : null}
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

		.reader :global(.dock) {
			margin-inline-end: -2rem;
		}

		.on-phone {
			display: none;
		}
	}

	.hint {
		padding-bottom: 0.6rem;
		color: var(--muted);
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

	.about {
		color: var(--muted);
		overflow-wrap: anywhere;
	}

	.origin {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 1.25rem;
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
		align-items: center;
		justify-content: end;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	nav :global(form) {
		flex: none;
		width: max-content;
	}

	nav .last {
		margin-inline-end: 0.75rem;
	}

	nav .round {
		width: 3rem;
		height: 3rem;
		color: var(--text);
	}

	nav .round:last-child {
		margin-inline-end: -0.75rem;
	}

	nav i {
		padding-inline: 0.15em;
		color: var(--muted);
		font-style: normal;
	}

	.chip {
		min-height: 3rem;
	}

	@media (max-width: 71.99rem) {
		.away,
		.last,
		.beside-text {
			display: none;
		}
	}

	@media (max-width: 23rem) {
		.on-phone .chip {
			padding-inline: 0.85rem;
		}

		.on-phone .chip > span {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
	}

	.more {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
	}

	.more:not(:has(*)) {
		display: none;
	}

	details[open] > .button {
		margin-bottom: 0.9rem;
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
