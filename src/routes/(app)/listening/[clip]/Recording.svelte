<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import Bubble from '#lib/components/Bubble.svelte';
	import Dock from '#lib/components/Dock.svelte';
	import Exercise from '#lib/components/exercises/Exercise.svelte';
	import { isWritten } from '#lib/components/exercises/fields.ts';
	import Failure from '#lib/components/Failure.svelte';
	import Form from '#lib/components/Form.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Meanwhile from '#lib/components/Meanwhile.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Onward from '#lib/components/Onward.svelte';
	import Page from '#lib/components/Page.svelte';
	import Sources from '#lib/components/Sources.svelte';
	import TalkAbout from '#lib/components/TalkAbout.svelte';
	import { LISTENING_KINDS, type Result } from '#lib/exercises/types.ts';
	import type { ClipSoFar } from '#lib/server/listening/writer.ts';
	import { addressOf, type Spoken } from '#lib/speech.ts';
	import { Tape } from '#lib/tape.svelte.ts';
	import { player } from '#lib/voice.svelte.ts';
	import type { ActionData, PageData } from './$types';
	import Hear from './Hear.svelte';
	import Transcript from './Transcript.svelte';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const here = $derived(`/listening/${data.id}`);
	const { learning: lang, native, explained } = $derived(data.languages);

	/** What is written so far. */
	let live = $state.raw<ClipSoFar | null>(null);
	const clip = $derived(data.lines.length || !live ? data : live);
	const { lines } = $derived(clip);

	const tape = new Tape();
	const spoken = $derived(
		lines.map(({ text, spoken, voice }, index): Spoken => ({
			...{ text: spoken || text, language: lang, voice },
			address: `${here}/sound/${index}`
		}))
	);
	$effect(() => {
		const [written, isComplete] = [spoken, data.lines.length > 0];
		untrack(() => tape.fill(written, isComplete));
	});
	$effect(() => tape.follow());

	const speakers = $derived(lines.map(({ speaker }) => speaker));
	const names = $derived([...new Set(speakers)]);
	const canPlay = $derived(player.can(lang, new Set(lines.map(({ voice }) => voice)).size));
	const canStandIn = $derived(!canPlay && player.can(lang));
	let isStandIn = $state(false);
	/** Remembers that the browser may read a conversation, too. */
	const STAND_IN = 'one-voice';
	$effect(() => {
		if (canStandIn && !isStandIn && localStorage.getItem(STAND_IN)) untrack(standIn);
	});
	function standIn() {
		isStandIn = true;
		tape.useStandIn();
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

	const hasDock = $derived(lines.length > 0 && (isHeard || !isSure));

	const open = $derived(data.exercises.filter(({ result }) => !result));
	const wrong = $derived(
		data.exercises.flatMap((one) => (one.result === 'wrong' ? [describe(one)] : []))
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
		data.wantsTranscript && data.isOpen
			? null
			: (data.exercises.find((one) => one.number === number) ?? null)
	);
	const next = $derived.by(() => {
		const left = open.filter(({ number }) => number !== exercise?.number);
		const following = left.find(({ number }) => number > (exercise?.number ?? 0)) ?? left[0];
		return following
			? { href: `${here}?n=${following.number}`, name: 'Next' }
			: { href: `${here}?transcript`, name: 'Done' };
	});
	const isFinished = $derived(data.exercises.length > 0 && !open.length);

	/** Whoever has done the last one with the keyboard is told how it went. */
	let ending = $state<HTMLElement>();
	afterNavigate(({ from }) => {
		if (from?.url.pathname === here) ending?.focus({ preventScroll: true });
	});

	/** Whether the exercise is about a single line, which is what they play then. */
	const isAboutLine = $derived.by(() => {
		const about = exercise?.result ? exercise.exercise : exercise?.asked;
		if (!about || about.kind === 'question') return false;
		return 'line' in about && about.line !== undefined;
	});
	const low = new MediaQuery('(max-height: 36rem)', false);
	const isThin = $derived(isAboutLine || (exercise !== null && low.current));

	/** Not over at once, or the button they leave the field for would move away under the finger. */
	const STILL_TYPING = 400;
	let isTyping = $state(false);
	let typing: ReturnType<typeof setTimeout> | undefined;
	function onfocusin({ target }: FocusEvent) {
		clearTimeout(typing);
		if (isWritten(target)) isTyping = true;
		else onfocusout();
	}
	function onfocusout() {
		clearTimeout(typing);
		typing = setTimeout(() => (isTyping = false), STILL_TYPING);
	}

	const NAMES = new Map<string, string>(LISTENING_KINDS.map(({ kind, name }) => [kind, name]));
	/** What an exercise that went wrong was about: its kind, and the line or the question. */
	function describe({ number, exercise }: Extract<(typeof data.exercises)[number], { result: Result }>) {
		const { kind } = exercise;
		const isQuestion = kind === 'question';
		const line = 'line' in exercise ? data.lines[exercise.line ?? -1]?.text : '';
		return {
			...{ number, isQuestion, text: isQuestion ? exercise.question : line },
			name: isQuestion ? '' : (NAMES.get(kind) ?? 'Reply')
		};
	}

	/** The rest of the address stays, or SvelteKit would take the answer for a new page and scroll up. */
	const to = (action: string) => {
		const n = page.url.searchParams.get('n');
		return n ? `?n=${n}&/${action}` : `?/${action}`;
	};

	/** For those who do not see it appear. */
	const status = $derived(data.writing ? (lines.length ? 'You can listen already' : live?.isSearching ? 'Looking it up…' : 'Writing…') : '');
</script>

<svelte:head>
	<title>{data.title || 'Listening'} – Tonguetied</title>
</svelte:head>

<p class="visually-hidden" role="status">{status}</p>

<JobWatcher
	job={data.writing}
	url="{here}/events"
	onprogress={(progress: ClipSoFar | null) => (live = progress ?? live)}
/>

{#snippet hear(line: number, look: 'button' | 'icon' | 'text' | 'meaning' = 'button')}
	<Hear {tape} index={line} line={data.lines[line]} {look} canPlay={isHeard} {lang} {native} />
{/snippet}

{#snippet transcript()}
	<Transcript {lines} words={data.words} {tape} canPlay={isHeard} {lang} {native} />
{/snippet}

<div class={{ clip: true, docked: hasDock, thin: isThin, typing: isTyping }} {onfocusin} {onfocusout}>
	<Page
		title={clip.title || (data.writing ? 'Writing…' : 'Not finished')}
		titleLang={clip.title ? lang : undefined}
		back={{ href: '/listening', name: 'Listening' }}
		centered
		filled
		small={exercise !== null}
	>
		{#snippet actions()}
			{#if data.lines.length || data.writing}
				{#if exercise && data.exercises.length > 1}
					<span class="muted">{exercise.number} of {data.exercises.length}</span>
				{/if}
				<Menu label="This recording">
					{#if exercise}
						{#if data.isOpen}
							<a class="item" href="{here}?transcript">Transcript</a>
						{:else}
							<Form action="?/transcript">
								{#snippet children()}<button class="item">Show the transcript</button>{/snippet}
							</Form>
						{/if}
					{/if}
					<details>
						<summary class="item">Delete</summary>
						<Form action="?/delete">
							{#snippet children()}<button class="item danger">Delete for good</button>{/snippet}
						</Form>
					</details>
				</Menu>
			{/if}
		{/snippet}

		{#if isSilent}
			<div class="panel">
				{#if canStandIn}
					<p>There is no voice for a conversation here.</p>
				{:else}
					<p>There is no voice for {data.learning.name} here.</p>
				{/if}
				<div class="buttons">
					{#if canStandIn}
						<button
							type="button"
							class={['button', { quiet: isFinished }]}
							onclick={() => {
								localStorage.setItem(STAND_IN, 'yes');
								standIn();
							}}>Use the browser’s voice</button
						>
					{/if}
					{#if exercise && data.isOpen}
						<a class={['button', { quiet: canStandIn }]} href="{here}?transcript">Read it instead</a>
					{:else if exercise}
						<Form action="?/transcript">
							{#snippet children()}
								<button class={['button', { quiet: canStandIn }]}>Read it instead</button>
							{/snippet}
						</Form>
					{/if}
				</div>
			</div>
		{/if}

		{#if !lines.length && !data.writing}
			<Failure reason={form?.clipError ?? data.failure ?? 'It was interrupted.'}>
				<Form action="?/again">
					{#snippet children()}<button class="button">Try again</button>{/snippet}
				</Form>
				<Form action="?/delete">
					{#snippet children()}<button class="button quiet">Delete</button>{/snippet}
				</Form>
			</Failure>
		{:else if exercise}
			{#if exercise.number === 1 && !exercise.result && clip.situation}
				<p class="muted" lang={explained} dir="auto">{clip.situation}</p>
			{/if}
			<Exercise
				{exercise}
				mode={data.mode}
				languages={data.languages}
				error={form?.answerError}
				{next}
				{hear}
				{to}
			/>
		{:else}
			{#if clip.situation || data.about}
				<p class="muted" lang={clip.situation ? explained : undefined} dir="auto">
					{clip.situation || data.about}
				</p>
			{/if}
			<Meanwhile waiting={Boolean(data.writing) && !lines.length} />
			{#if data.writing || !data.exercises.length}
				{#if names.length}
					<ul class="people" aria-hidden="true">
						{#each names as name (name)}
							<li class={{ talks: tape.current >= 0 && speakers[tape.current] === name }}>{name}</li>
						{/each}
					</ul>
					{#if data.writing && data.wantsExercises}
						<p class="muted later">The exercises come in a moment.</p>
					{/if}
				{:else}
					<div class="panel">
						<Bubble author="teacher" typing />
						<p>{live?.isSearching ? 'Looking it up…' : 'This takes a minute or two.'}</p>
					</div>
				{/if}
			{/if}

			{#if data.lines.length}
				{#if isFinished}
					<h2 tabindex="-1" bind:this={ending}>{wrong.length ? 'Done' : 'All correct'}</h2>
				{/if}
				{#if form?.saveError}<p class="error" role="alert">{form.saveError}</p>{/if}
				{#if form?.clipError}<p class="error" role="alert">{form.clipError}</p>{/if}
				{#snippet another()}
					<Form action="?/another">
						{#snippet children(pending)}
							<button class="button quiet">{pending ? 'Starting…' : 'One more'}</button>
						{/snippet}
					</Form>
				{/snippet}
				{#if open.length && !isSilent}
					<div class="buttons">
						<a class="button" href="{here}?n={open[0]?.number}">Exercises</a>
						{@render another()}
					</div>
				{:else}
					<Onward next={data.next}><TalkAbout kind="recording" id={data.id} />{@render another()}</Onward>
				{/if}
				{#if wrong.length && isFinished}
					<section aria-labelledby="wrong-title">
						<h2 id="wrong-title">Went wrong</h2>
						<ul class="rows">
							{#each wrong as { number, isQuestion, text, name } (number)}
								<li>
									<a class="about" href="{here}?n={number}">
										{#if text}
											<span lang={isQuestion ? explained : lang} dir="auto">{text}</span>
										{/if}
										{#if name}<small>{name}</small>{/if}
									</a>
								</li>
							{/each}
						</ul>
					</section>
				{/if}
				{#if data.exercises.length && data.isOpen}
					<section aria-labelledby="transcript-title">
						<h2 id="transcript-title">Transcript</h2>
						{@render transcript()}
					</section>
				{:else if data.isOpen}
					<details class="hidden-text">
						<summary class="button quiet">Transcript</summary>
						{@render transcript()}
					</details>
				{/if}
				<Sources sources={data.sources} />
			{/if}
		{/if}

		{#if data.lines.length}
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
		{/if}
		{#if hasDock}
			<Dock
				{tape}
				title={clip.title}
				{speakers}
				isGrowing={Boolean(data.writing)}
				usual={data.voice.speed}
				beside={isAboutLine ? 'line' : exercise ? 'whole' : 'nothing'}
				quiet={exercise !== null || isFinished}
				{isThin}
			/>
		{/if}
	</Page>
</div>

<style>
	/* What the player takes at the bottom. */
	.docked {
		--dock: calc(5.9rem + env(safe-area-inset-bottom));
	}

	.docked.thin {
		--dock: calc(4.2rem + env(safe-area-inset-bottom));
	}

	/* An open keyboard leaves no room for it. */
	@media (max-height: 36rem) {
		.typing :global(.dock) {
			position: static;
		}
	}

	/* The end of a page without exercises. */
	.clip :global(main > :nth-last-child(2):not(.exercise, aside)) {
		margin-bottom: 1.5rem;
	}

	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.8rem;
	}

	/* Who is talking. */
	.people {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: start;
		gap: 1rem;
		padding-block: clamp(1rem, 8svh, 5rem);
	}

	.people li {
		display: grid;
		grid-auto-flow: column;
		place-content: center;
		gap: 0.4rem;
		min-width: min(8.5rem, 34vw);
		min-height: min(8.5rem, 34vw);
		padding: 1rem;
		border-radius: 2.6rem 2.6rem 2.6rem 0.4rem;
		background: var(--surface);
		color: var(--muted);
		font: 700 1.4rem / 1.2 var(--display);
		overflow-wrap: anywhere;
		transition: background 0.2s;
	}

	.people li:nth-child(2) {
		margin-top: 3rem;
		border-radius: 2.6rem 2.6rem 0.4rem;
	}

	.people .talks {
		background: var(--text);
		color: var(--ground);
	}

	.later {
		text-align: center;
	}

	.rows .about {
		flex-direction: column;
		align-items: start;
		gap: 0.1rem;
	}

	.hidden-text[open] > summary {
		margin-bottom: 1rem;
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
</style>
