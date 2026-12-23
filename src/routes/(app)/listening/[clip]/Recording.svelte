<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import Exercise from '#lib/components/exercises/Exercise.svelte';
	import Failure from '#lib/components/Failure.svelte';
	import Form from '#lib/components/Form.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Page from '#lib/components/Page.svelte';
	import Sources from '#lib/components/Sources.svelte';
	import { LISTENING_KINDS, type Result } from '#lib/exercises/types.ts';
	import type { ClipSoFar } from '#lib/server/listening/writer.ts';
	import { addressOf, type Spoken } from '#lib/speech.ts';
	import { player } from '#lib/voice.svelte.ts';
	import type { ActionData, PageData } from './$types';
	import Dock from './Dock.svelte';
	import Hear from './Hear.svelte';
	import { Tape } from './tape.svelte.ts';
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
	const isHeard = $derived(canPlay || isStandIn);
	/** The browser takes a moment to say which voices it has. */
	let isSure = $state(false);
	onMount(() => {
		const timer = setTimeout(() => (isSure = true), 800);
		return () => clearTimeout(timer);
	});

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

	const NAMES = new Map<string, string>(LISTENING_KINDS.map(({ kind, name }) => [kind, name]));
	/** What an exercise that went wrong was about: its kind, and the line or the question. */
	function describe({ number, exercise }: Extract<(typeof data.exercises)[number], { result: Result }>) {
		const { kind } = exercise;
		const isQuestion = kind === 'question';
		const line = 'line' in exercise ? data.lines[exercise.line ?? -1]?.text : '';
		return {
			...{ number, isQuestion, text: isQuestion ? exercise.question : line },
			name: isQuestion ? '' : (NAMES.get(kind) ?? 'What to say')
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

<div class={{ clip: true, docked: hasDock }}>
	<Page
		title={clip.title || (data.writing ? 'Writing…' : 'Not finished')}
		titleLang={clip.title ? lang : undefined}
		back={{ href: '/listening', name: 'Listening' }}
		centered
	>
		{#snippet actions()}
			{#if data.lines.length}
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

		{#if lines.length && isSure && !isHeard}
			<div class="silent">
				{#if canStandIn}
					<p>There is no voice for a conversation here.</p>
					<button
						type="button"
						class="button quiet"
						onclick={() => {
							isStandIn = true;
							tape.useStandIn();
						}}>Use the browser’s voice</button
					>
				{:else}
					<p>There is no voice for {data.learning.name} here, so you can only read it.</p>
				{/if}
			</div>
		{/if}

		{#if !lines.length && !data.writing}
			<Failure reason={form?.clipError ?? data.failure ?? 'It was interrupted.'} />
			<div class="buttons">
				<Form action="?/again">
					{#snippet children()}<button class="button">Try again</button>{/snippet}
				</Form>
				<Form action="?/delete">
					{#snippet children()}<button class="button quiet">Delete</button>{/snippet}
				</Form>
			</div>
		{:else if exercise}
			{#if !exercise.result && open.length === data.exercises.length && clip.situation}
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
			{#if data.writing || !data.exercises.length}
				<ul class="people" aria-hidden="true">
					{#each names as name (name)}
						<li class={{ talks: tape.current >= 0 && speakers[tape.current] === name }}>{name}</li>
					{:else}
						<li class="nobody"><i></i><i></i><i></i></li>
					{/each}
				</ul>
				{#if live?.isSearching}
					<p class="muted later">Looking it up…</p>
				{:else if data.writing && data.wantsExercises}
					<p class="muted later">The exercises come in a moment.</p>
				{/if}
			{/if}

			{#if isFinished && wrong.length}
				<section aria-labelledby="wrong-title">
					<h2 id="wrong-title">Went wrong</h2>
					<ul class="rows">
						{#each wrong as { number, isQuestion, text, name } (number)}
							<li>
								<a href="{here}?n={number}">
									{#if text}
										<span class="about" lang={isQuestion ? explained : lang} dir="auto">{text}</span>
									{/if}
									{#if name}<small>{name}</small>{/if}
								</a>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			{#if data.lines.length}
				{#if form?.saveError}<p class="error" role="alert">{form.saveError}</p>{/if}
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
				{#if form?.clipError}<p class="error" role="alert">{form.clipError}</p>{/if}
				<div class="buttons">
					{#if open.length}
						<a class="button" href="{here}?n={open[0]?.number}">Exercises</a>
					{/if}
					<Form action="?/another">
						{#snippet children(pending)}
							<button class={['button', { quiet: !isFinished }]}>
								{pending ? 'Starting…' : 'Another one about this'}
							</button>
						{/snippet}
					</Form>
				</div>
			{/if}
		{/if}

		{#if data.lines.length}
			<noscript>
				<ol class="sounds" aria-label="Lines">
					{#each spoken as line, index (index)}
						<li><audio controls preload="none" src={addressOf(line)}></audio></li>
					{/each}
				</ol>
			</noscript>
		{/if}
		{#if hasDock}
			<Dock {tape} {speakers} isGrowing={Boolean(data.writing)} usual={data.voice.speed} quiet={exercise !== null || isFinished} />
		{/if}
	</Page>
</div>

<style>
	/* What the player takes at the bottom. */
	.docked {
		--dock: calc(5.9rem + env(safe-area-inset-bottom));
	}

	/* A column, so that the player is at the bottom even when there is little above it. */
	.clip :global(main) {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
		padding-bottom: 0;
	}

	.clip :global(.exercise) {
		flex: 1;
	}

	.clip > :global(main) > :global(.buttons) {
		padding-bottom: 1.5rem;
	}

	.silent {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem 1.25rem;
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
		min-width: 8.5rem;
		min-height: 8.5rem;
		padding: 1rem 1.25rem;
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

	@keyframes blink {
		50% {
			opacity: 0.25;
		}
	}

	.nobody i {
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: var(--muted);
		animation: blink 1.2s infinite;
	}

	.nobody i:nth-child(2) {
		animation-delay: 0.2s;
	}

	.nobody i:nth-child(3) {
		animation-delay: 0.4s;
	}

	.later {
		text-align: center;
	}

	.rows a {
		justify-content: space-between;
	}

	.rows small {
		flex-shrink: 0;
	}

	.about {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.hidden-text[open] > summary {
		margin-bottom: 1rem;
	}

	.sounds {
		display: grid;
		gap: 0.5rem;
	}

	audio {
		width: 100%;
	}
</style>
