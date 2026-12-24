<script lang="ts">
	// A recording in three steps, always in this order: they listen, they answer without the sound, and
	// they hear it once more with the text.
	import { onMount, untrack } from 'svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import Dock from '#lib/components/Dock.svelte';
	import Exercise from '#lib/components/exercises/Exercise.svelte';
	import Face from '#lib/components/Face.svelte';
	import Failure from '#lib/components/Failure.svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Meanwhile from '#lib/components/Meanwhile.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Onward from '#lib/components/Onward.svelte';
	import Page from '#lib/components/Page.svelte';
	import Phrases from '#lib/components/Phrases.svelte';
	import Progress from '#lib/components/Progress.svelte';
	import Sources from '#lib/components/Sources.svelte';
	import TalkAbout from '#lib/components/TalkAbout.svelte';
	import Wait from '#lib/components/Wait.svelte';
	import type { Part } from '#lib/exercises/types.ts';
	import { FORMS } from '#lib/listening.ts';
	import type { ClipSoFar } from '#lib/server/listening/writer.ts';
	import { addressOf, speedName, type Spoken } from '#lib/speech.ts';
	import { Tape } from '#lib/tape.svelte.ts';
	import { player } from '#lib/voice.svelte.ts';
	import type { ActionData, PageData } from './$types';
	import Hear from './Hear.svelte';
	import NewHere from '#lib/components/NewHere.svelte';
	import Listening from './Listening.svelte';
	import Steps from './Steps.svelte';
	import Transcript from './Transcript.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const here = $derived(`/listening/${data.id}`);
	const { learning: lang, native, explained } = $derived(data.languages);
	const { step } = $derived(data);

	/** What is written so far. */
	let live = $state.raw<ClipSoFar | null>(null);
	const clip = $derived(data.lines.length || !live ? data : live);
	const { lines } = $derived(clip);
	/** Nothing more will be said, even if the questions are not there yet. */
	const isTold = $derived(data.lines.length > 0 || Boolean(live?.isTold));

	const tape = new Tape();
	const spoken = $derived(
		lines.map(({ text, spoken, voice }, index): Spoken => ({
			...{ text: spoken || text, language: lang, voice },
			address: `${here}/sound/${index}`
		}))
	);
	$effect(() => {
		const [written, isComplete] = [spoken, isTold];
		untrack(() => tape.fill(written, isComplete));
	});
	$effect(() => tape.follow());

	const speakers = $derived(lines.map(({ speaker }) => speaker));
	const canPlay = $derived(player.can(lang, new Set(lines.map(({ voice }) => voice)).size));
	const canStandIn = $derived(!canPlay && player.can(lang));
	let isStandIn = $state(false);
	/** Remembers that the browser may read a conversation, too. */
	const STAND_IN = 'one-voice';
	$effect(() => {
		if (canStandIn && !isStandIn && localStorage.getItem(STAND_IN)) untrack(() => standIn(false));
	});
	function standIn(begins: boolean) {
		isStandIn = true;
		tape.useStandIn(false);
		if (begins) begin();
	}
	const isHeard = $derived(canPlay || isStandIn);
	/** The browser takes a moment to say which voices it has. */
	let isSure = $state(false);
	onMount(() => {
		const timer = setTimeout(() => (isSure = true), 800);
		return () => clearTimeout(timer);
	});
	/** Nobody can answer by ear what they cannot hear. */
	const isSilent = $derived(lines.length > 0 && isSure && !isHeard);

	const open = $derived(data.exercises.filter(({ result }) => !result));
	const answered = $derived(data.exercises.filter(({ result }) => result));
	const right = $derived(answered.filter(({ result }) => result !== 'wrong').length);
	const isFinished = $derived(answered.length > 0 && !open.length);
	/** The lines that answers went wrong about. */
	const missed = $derived(
		new Map(
			data.exercises.flatMap((one) => {
				if (one.result !== 'wrong') return [];
				const { number, exercise } = one;
				const places =
					exercise.kind === 'details'
						? exercise.fields.map(({ line }) => line)
						: 'line' in exercise && exercise.line !== undefined
							? [exercise.line]
							: [];
				return places.map((place) => [place, `?n=${number}`] as const);
			})
		)
	);

	/** Once it is answered another one is next, but it stays until they go on. */
	let kept = { search: '', number: 0 };
	const number = $derived.by(() => {
		const { search } = page.url;
		if (!kept.number || kept.search !== search)
			kept = { search, number: form?.number ?? data.number ?? 0 };
		return kept.number;
	});
	const exercise = $derived(
		step === 'questions' ? (data.exercises.find((one) => one.number === number) ?? null) : null
	);
	const next = $derived.by(() => {
		const after = (one: { number: number }) => one.number > (exercise?.number ?? 0);
		const left = open.filter((one) => one !== exercise);
		const isLooking = !left.length && form?.number !== exercise?.number;
		const following = left.find(after) ?? left[0] ?? (isLooking ? answered.find(after) : undefined);
		return following
			? { href: `${here}?n=${following.number}`, name: 'Next' }
			: { href: `${here}?transcript`, name: 'Read along' };
	});

	const questions = $derived({ href: `?n=${open[0]?.number ?? 1}`, name: 'Go to the questions' });
	const reading = { href: '?transcript', name: 'Go to the text' };
	const steps = $derived([
		{
			...{ name: 'Listen', href: '?listen', isNow: step === 'listen' },
			...{ isOver: data.hasHeard || step !== 'listen', canGo: true }
		},
		...(data.hasQuestions
			? [
					{
						...{ name: 'Questions', href: questions.href, isNow: step === 'questions' },
						...{ isOver: isFinished, canGo: data.hasHeard || data.isOpen }
					}
				]
			: []),
		{
			...{ name: 'Read along', href: reading.href, isNow: step === 'read' },
			...{ isOver: step === 'done', canGo: data.lines.length > 0 && data.isOpen }
		}
	]);

	/** They have begun to listen, and it is on the page how that goes. */
	let isBegun = $state(false);
	let isOver = $state(false);
	/** From a tap, or phones would not play it. */
	function begin() {
		isBegun = true;
		isOver = false;
		tape.from(0);
	}
	/** Long enough to read what comes now. */
	const MOMENT = 1200;
	let going: ReturnType<typeof setTimeout> | undefined;
	tape.onend = () => {
		if (step !== 'listen') return;
		isOver = true;
		going = setTimeout(() => goto(data.hasQuestions ? questions.href : reading.href), MOMENT);
	};
	/** Nothing plays on in the next step or under the next question. */
	$effect(() => {
		void [step, exercise?.number];
		return () => {
			clearTimeout(going);
			tape.stop();
			isBegun = isOver = false;
		};
	});
	/** Whoever comes from another step does not have to press anything to hear it. */
	afterNavigate(({ from, type }) => {
		if (type === 'enter' || from?.url.pathname !== here) return;
		if (type !== 'popstate' && isHeard && lines.length) {
			if (step === 'listen') begin();
			else if (step === 'read' && !data.isQuiet) tape.from(0);
		}
		if (!document.activeElement?.closest('main'))
			document.querySelector<HTMLElement>('main h2[tabindex]')?.focus({ preventScroll: true });
	});

	/** For the end: what has been missed first. */
	const MOST_WORDS = 8;
	const words = $derived.by(() => {
		const places = [...data.words.keys()].sort((a, b) => Number(missed.has(b)) - Number(missed.has(a)));
		const all = places.flatMap((place) => data.words[place] ?? []);
		return [...new Map(all.map((one) => [one.term, one])).values()].slice(0, MOST_WORDS);
	});

	/** The step stays in the address, or SvelteKit would take the answer for another page. */
	const to = (action: string) => {
		const step = [...page.url.searchParams].find(([name]) => !name.startsWith('/'));
		return step ? `?${new URLSearchParams([step])}&/${action}` : `?/${action}`;
	};

	/** For those who do not see it appear. */
	const status = $derived(!data.writing ? '' : lines.length ? 'You can listen already' : live?.isSearching ? 'Looking it up…' : '');
</script>

<svelte:head>
	<title>{data.title || 'New recording'} – Tonguetied</title>
</svelte:head>

<p class="visually-hidden" role="status">{status}</p>

<JobWatcher
	job={data.writing}
	url="{here}/events"
	onprogress={(progress: ClipSoFar | null) => (live = progress ?? live)}
/>

{#snippet hear(about: number | Part | null, look: 'button' | 'icon' | 'text' | 'meaning' = 'button')}
	<Hear
		{tape}
		lines={about}
		line={typeof about === 'number' ? data.lines[about] : undefined}
		{look}
		canPlay={isHeard}
		{lang}
		{native}
		sounds={spoken.map((one) => addressOf(one))}
	/>
{/snippet}

<!-- Without a script there is nothing to play them one after the other. -->
{#snippet sounds()}
	<noscript>
		<ol class="sounds" aria-label="Lines">
			{#each spoken as line, index (index)}
				<li>
					<span>{index + 1}</span>
					<audio controls preload="none" src={addressOf(line)}></audio>
				</li>
			{/each}
		</ol>
	</noscript>
{/snippet}

{#snippet readInstead(looks: string)}
	{#if data.isOpen}
		<a class={looks} href={reading.href}>Read it instead</a>
	{:else}
		<Form action="?/transcript">
			{#snippet children()}<button class={looks}>Read it instead</button>{/snippet}
		</Form>
	{/if}
{/snippet}

{#snippet silence()}
	<div class="panel">
		{#if canStandIn}
			<p>There is only the voice of your browser, so everybody sounds the same.</p>
		{:else if data.voice.isUp}
			<p>There is no voice for {data.learning.name} here.</p>
		{:else}
			<p>There is no voice at the moment.</p>
			{#if data.isOwner}
				<p class="muted">Start it on the computer the app runs on: <code>docker compose up -d voice</code></p>
			{/if}
		{/if}
		<div class="buttons">
			{#if canStandIn}
				<button
					type="button"
					class={['button', { quiet: step !== 'listen' }]}
					onclick={() => {
						localStorage.setItem(STAND_IN, 'yes');
						standIn(step === 'listen');
					}}>Use it</button
				>
			{/if}
			{#if data.lines.length}{@render readInstead(canStandIn || step !== 'listen' ? 'button quiet' : 'button')}{/if}
		</div>
	</div>
{/snippet}

<Page
	title={clip.title || (data.writing ? 'New recording' : 'Not finished')}
	titleLang={clip.title ? lang : undefined}
	back={{ href: '/listening', name: 'Listen' }}
	centered
	filled={step !== 'done'}
	small
>
	{#snippet actions()}
		{#if data.lines.length || data.writing}
			<Menu label="This recording">
				<a class="item" href="/settings/listening#speed">Speed <small>{speedName(data.voice.speed)}</small></a>
				{#if data.lines.length && !data.isOpen}{@render readInstead('item')}{/if}
				<details>
					<summary class="item">Delete</summary>
					<Form action="?/delete">
						{#snippet children()}<button class="item danger">Delete for good</button>{/snippet}
					</Form>
				</details>
			</Menu>
		{/if}
	{/snippet}

	{#if !lines.length && !data.writing}
		<Failure reason={form?.error ?? data.failure ?? ''}>
			<Form action="?/again">
				{#snippet children()}<button class="button">Try again</button>{/snippet}
			</Form>
			<Form action="?/delete">
				{#snippet children()}<button class="button quiet">Delete</button>{/snippet}
			</Form>
		</Failure>
	{:else}
		{#if clip.title}<Steps {steps} />{/if}

		{#if !clip.title}
			{#if data.making}
				<Wait what="a recording" making={data.making} back={{ href: '/listening', name: 'Listen' }} />
			{/if}
		{:else if step === 'listen' && isBegun}
			<Listening
				{tape}
				title={clip.title}
				{speakers}
				isComplete={isTold}
				usual={data.voice.speed}
				then={data.hasQuestions ? 'Now the questions.' : 'Now with the text.'}
				{isOver}
				next={data.hasQuestions ? questions : reading}
			/>
		{:else if step === 'listen'}
			<div class="middle">
				<p class="muted">{clip.form ? `${FORMS[clip.form].name} · ` : ''}about {data.length} min</p>
				<h2 lang={clip.situation ? explained : lang} dir="auto">{clip.situation || clip.title}</h2>
				{#if lines.some(({ text }) => !text) && !data.exercises.some(({ result }) => result)}
					<NewHere
						items={lines.flatMap(({ text, meaning }) => (text && meaning ? { text, means: meaning } : []))}
						learning={lang}
						{native}
					/>
				{/if}
				{#if isSilent}
					{@render silence()}
				{:else}
					<p>Just listen. {data.hasQuestions ? 'The questions come' : 'The text comes'} after it.</p>
				{/if}
				{@render sounds()}
			</div>
			<div class="foot">
				{#if !lines.length && data.making}
					<Progress making={data.making} then="You can leave this page, I will tell you." />
				{:else if !isSilent}
					<button type="button" class="button wide scripted" onclick={begin}><Icon name="play" />Listen</button>
					{#if data.isQuiet && data.lines.length}
						<p class="muted">This needs sound.</p>
						{@render readInstead('link')}
					{/if}
				{/if}
				<noscript>
					<a class="button wide" href={data.hasQuestions ? questions.href : reading.href}>
						{data.hasQuestions ? questions.name : reading.name}
					</a>
				</noscript>
			</div>
		{:else if step === 'questions' && !exercise}
			<div class="middle nearly" role="status">
				<div class="face"><Face character={page.data.character} thinking /></div>
				<h2 tabindex="-1">The questions are nearly there.</h2>
				<a class="button quiet" href="?listen">Hear it once more</a>
			</div>
		{:else if exercise}
			{#if isSilent && !data.isOpen}{@render silence()}{/if}
			<div class="ask">
				{#if data.isBack && !exercise.result}
					<p class="muted">You had heard it once. <a href="?listen">Hear it again</a></p>
				{/if}
				<p class="muted count">Question {exercise.number} of {data.exercises.length}</p>
				<Exercise
					{exercise}
					mode={data.mode}
					languages={data.languages}
					title="Question"
					error={form?.answerError}
					{next}
					{hear}
					{to}
				/>
			</div>
		{:else if step === 'read'}
			<div>
				<h2 tabindex="-1">Once more, with the text</h2>
				<p class="muted">
					{isFinished ? `${right} of ${answered.length} right. ` : ''}{isHeard ? 'Tap a line to hear it. ' : ''}What
					it means is behind the dots.
				</p>
			</div>
			{#if form?.saveError}<p class="error" role="alert">{form.saveError}</p>{/if}
			<Transcript {lines} words={data.words} {tape} canPlay={isHeard} {missed} save={to('save')} {lang} {native} />
			{@render sounds()}
			<Sources sources={data.sources} />
			{#if isHeard || !isSure}
				<Dock {tape} title={clip.title} {speakers} usual={data.voice.speed} quiet>
					{#snippet after()}<a class="link done" href="?done">Done</a>{/snippet}
				</Dock>
			{:else}
				<div class="foot"><a class="button wide" href="?done">Done</a></div>
			{/if}
		{:else}
			<div class="end">
				<h2 tabindex="-1">
					{isFinished ? (right === answered.length ? 'All correct' : `${right} of ${answered.length} right`) : 'Done'}
				</h2>
				{#if words.length}
					<section class="section" aria-labelledby="words-title">
						<h2 id="words-title">Words to save</h2>
						<Phrases phrases={words} {lang} from={{}} action={to('save')} />
						{#if form?.saveError}<p class="error" role="alert">{form.saveError}</p>{/if}
					</section>
				{/if}
				{#if form?.clipError}<p class="error" role="alert">{form.clipError}</p>{/if}
				<Onward next={data.next}>
					<Form action={to('another')}>
						{#snippet children(pending)}
							<button class="button quiet">{pending ? 'Starting…' : 'Another recording'}</button>
						{/snippet}
					</Form>
					<TalkAbout kind="recording" id={data.id} />
				</Onward>
			</div>
		{/if}
		<Meanwhile waiting={Boolean(data.writing) && !lines.length} />
	{/if}
</Page>

<style>
	h2 {
		font-size: 1.75rem;
		line-height: 1.15;
	}

	.middle {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
		margin-block: auto;
		overflow-wrap: anywhere;
	}

	.middle h2 {
		font-size: clamp(1.9rem, 8vw, 2.4rem);
		text-wrap: balance;
	}

	.nearly {
		justify-items: start;
	}

	.nearly h2 {
		font-size: 1.75rem;
	}

	.face {
		width: 5.25rem;
	}

	.foot {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: center;
		gap: 0.5rem;
		padding-bottom: calc(1.25rem + env(safe-area-inset-bottom));
	}

	/* It goes on below them with the question, without a gap. */
	.ask {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 0.75rem;
	}

	.end {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.75rem;
		padding-block: 0.75rem 2rem;
	}

	/* What comes next is in sight, also below words to save. */
	@media (max-height: 40rem) {
		.end {
			gap: 1rem;
			padding-top: 0;
		}
	}

	.count {
		font-weight: 600;
	}

	.done {
		color: var(--text);
		font-weight: 600;
	}

	.sounds {
		display: grid;
		gap: 0.5rem;
	}

	.sounds li {
		display: flex;
		align-items: center;
		gap: 1rem;
	}

	audio {
		flex: 1;
		min-width: 0;
	}

	@media (scripting: none) {
		.scripted {
			display: none;
		}
	}
</style>
