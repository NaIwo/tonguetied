<script lang="ts">
	// One exercise, whatever its kind: the question, one button at the bottom that first checks and
	// then goes on, and what was right and why. It posts to these actions of its page:
	//   ?/answer (number, the answer, helped, skip)   ?/hint (number)   ?/dispute (number)
	import type { Component } from 'svelte';
	import { hideAnswer } from '#lib/exercises/ask.ts';
	import {
		LISTENING_KINDS,
		PRACTICE_KINDS,
		type AnswerMode,
		type ExerciseKind
	} from '#lib/exercises/types.ts';
	import type { Shown } from '#lib/server/practice/rounds.ts';
	import Form from '../Form.svelte';
	import Markdown from '../Markdown.svelte';
	import Build from './Build.svelte';
	import Change from './Change.svelte';
	import Details from './Details.svelte';
	import Dictation from './Dictation.svelte';
	import Fix from './Fix.svelte';
	import Gap from './Gap.svelte';
	import Guess from './Guess.svelte';
	import type { Hear, KindProps, Languages } from './kinds.ts';
	import Missing from './Missing.svelte';
	import Pair from './Pair.svelte';
	import Question from './Question.svelte';
	import Reply from './Reply.svelte';
	import Say from './Say.svelte';
	import Spot from './Spot.svelte';

	type Props = {
		exercise: Shown;
		mode: AnswerMode;
		languages: Languages;
		/** Why it was not taken, or why nobody could look at it again. */
		error?: string;
		/** Where it goes on. */
		next: { href: string; name: string; onclick?: (event: MouseEvent) => void };
		/** The address of an action, when the page has something else in its address. */
		to?: (action: string) => string;
		/** Needed when it is about something to listen to. */
		hear?: Hear;
	};
	let { exercise, mode, languages, error, next, hear, to = (action) => `?/${action}` }: Props = $props();

	/** The component of a kind only ever gets exercises of that kind. */
	const COMPONENTS: Record<ExerciseKind, unknown> = {
		gap: Gap,
		build: Build,
		reply: Reply,
		fix: Fix,
		change: Change,
		say: Say,
		guess: Guess,
		pair: Pair,
		question: Question,
		missing: Missing,
		dictation: Dictation,
		details: Details,
		spot: Spot
	};
	const NAMES = new Map<ExerciseKind, string>(
		[...PRACTICE_KINDS, ...LISTENING_KINDS].map(({ kind, name }) => [kind, name])
	).set('question', 'Question');

	const done = $derived(exercise.result ? exercise : null);
	const asked = $derived(exercise.result ? hideAnswer(exercise.exercise, mode) : exercise.asked);
	const Kind = $derived(COMPONENTS[asked.kind] as Component<KindProps<ExerciseKind>>);
	const name = $derived(
		asked.kind === 'build' && asked.isWord ? 'Build the word' : (NAMES.get(asked.kind) ?? '')
	);
	const canHelp = $derived(!exercise.result && exercise.canHelp);

	let box = $state<HTMLElement>();
	let outcome = $state<HTMLElement>();
	/** The one that has been on the page without an answer. */
	let open = 0;
	$effect(() => {
		if (!done) open = exercise.number;
		else if (open === exercise.number) {
			open = 0;
			outcome?.scrollIntoView({ block: 'nearest' });
		}
	});
	const isWriting = (target: EventTarget | null) =>
		target instanceof HTMLInputElement && target.type === 'text';

	/** The numbers pick, Enter does what the button at the bottom does. */
	function onkeydown(event: KeyboardEvent) {
		const { key, target } = event;
		if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
		if (key === 'Enter') {
			// Enter also confirms a word in Japanese and similar keyboards.
			if (event.isComposing || event.keyCode === 229) return;
			// Not on what somebody has gone to with the keyboard, to press it.
			const own = target instanceof Element && target.closest('a, button, summary, textarea');
			if (own && own.matches(':focus-visible')) return;
			event.preventDefault();
			box?.querySelector<HTMLElement>('[data-main]')?.click();
		} else if (/^[1-9]$/.test(key) && !isWriting(target) && !done) {
			// When there are several lists, the first in which nothing is picked yet.
			const lists = [...(box?.querySelectorAll('fieldset, .bank') ?? [])];
			const list = lists.find((one) => !one.querySelector(':checked')) ?? lists.at(-1);
			const option = list?.querySelectorAll<HTMLElement>('[data-key]')[Number(key) - 1];
			if (!option) return;
			event.preventDefault();
			if (option instanceof HTMLInputElement) option.focus({ preventScroll: true });
			option.click();
		}
	}

	/** An empty answer is not sent by mistake. */
	function onclick(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		const { form } = event.currentTarget;
		if (!form) return;
		const data = [...new FormData(form)];
		const parts = data.filter(([name, value]) => name.startsWith('answer') && value);
		if (parts.length >= (asked.kind === 'fix' || asked.kind === 'pair' ? 2 : 1)) return;
		event.preventDefault();
		const lists = [...form.querySelectorAll('fieldset')];
		const open = lists.find((list) => !list.querySelector(':checked'));
		if (parts.length && open) return open.querySelector<HTMLElement>('[data-key]')?.focus();
		form.querySelector<HTMLElement>('input:not([type="hidden"]), textarea, [data-key]')?.focus();
	}
</script>

<svelte:window {onkeydown} />

<div class="exercise" bind:this={box}>
	{#key exercise.number}
		<h2 tabindex="-1">{name}</h2>
		<Form action={to('answer')}>
			{#snippet children(pending)}
				<input type="hidden" name="number" value={exercise.number} />
				<div class="question"><Kind {asked} {done} {languages} {hear} /></div>
				{#if !done}
					{#if error}<p class="error" role="alert">{error}</p>{/if}
					<div class="bar">
						<div class="help">
							{#if !exercise.result && exercise.hint}
								<p role="status">
									<span class="muted">Hint</span>
									<b lang={languages.learning}>{exercise.hint}</b>
								</p>
							{:else if canHelp}
								<button class="link" formaction={to('hint')}>Hint</button>
							{/if}
							<button class="link" name="skip" value="1">I don’t know</button>
						</div>
						<button class="button" data-main {onclick}>{pending ? 'Checking…' : 'Check'}</button>
					</div>
				{/if}
			{/snippet}
		</Form>
	{/key}

	<div class="outcome" role="status" bind:this={outcome}>
		{#if done}
			{const { checked, exercise: content, result } = $derived(done)}
			{#if done.answer.trim()}
				<p class={['verdict', result]}>{result === 'wrong' ? 'Not quite' : 'Right'}</p>
			{/if}
			{#each [checked.reason, content.verdict ?? content.why].filter(Boolean) as reason, index (index)}
				<div lang={languages.explained} dir="auto">
					<Markdown text={reason} boldLang={languages.learning} />
				</div>
			{/each}
			{#if error}<p class="error" role="alert">{error}</p>{/if}
		{/if}
	</div>
	{#if done}
		<div class="bar">
			{#if done.canDispute}
				<Form action={to('dispute')}>
					{#snippet children(pending)}
						<input type="hidden" name="number" value={exercise.number} />
						<button class="link">{pending ? 'Looking again…' : 'Mine is right too'}</button>
					{/snippet}
				</Form>
			{/if}
			<a class="button" href={next.href} data-main data-next onclick={next.onclick}>{next.name}</a>
		</div>
	{/if}
</div>

<style>
	/* As high as the page and without the space below it, so that the button stays where the thumb is.
	   `--dock` is what a page keeps at the bottom. */
	.exercise {
		display: flex;
		flex-direction: column;
		min-height: calc(100svh - 5.75rem - var(--tabs) - var(--dock, 0rem));
		margin-bottom: calc(-3rem + min(3rem, var(--dock, 0rem)));
	}

	.exercise > :global(form:first-of-type) {
		align-content: start;
	}

	.exercise > :global(form:has(.bar)) {
		flex: 1;
		grid-template-rows: 1fr auto;
	}

	h2 {
		margin-bottom: 1rem;
		color: var(--muted);
		font: 600 1rem / 1.4 var(--body);
		letter-spacing: 0;
	}

	.question {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.5rem;
	}

	.question :global(.text) {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.6rem;
	}

	.question :global(.sentence) {
		font-size: 1.4rem;
		font-weight: 550;
		line-height: 1.5;
		overflow-wrap: anywhere;
		text-wrap: pretty;
	}

	/* Not behind the buttons when it is scrolled to. */
	.outcome {
		scroll-margin-bottom: calc(8rem + var(--dock, 0rem));
	}

	.outcome:not(:empty) {
		display: grid;
		gap: 0.35rem;
		margin-block: 1.25rem 1rem;
		padding-top: 1rem;
		border-top: 1px solid var(--separator);
		overflow-wrap: anywhere;
	}

	.verdict {
		font: 700 1.3rem / 1.3 var(--display);
		color: var(--success);
	}

	.verdict.wrong {
		color: var(--error);
	}

	.bar {
		position: sticky;
		z-index: 1;
		bottom: var(--dock, 0rem);
		display: grid;
		gap: 0.35rem;
		margin-top: auto;
		padding-block: 0.5rem calc(0.75rem + env(safe-area-inset-bottom));
		background: var(--ground);
	}

	.help {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0 1.25rem;
	}

	.link {
		color: var(--muted);
	}

	@media (min-width: 64rem) {
		.exercise {
			min-height: calc(100svh - 10rem);
			margin-bottom: 0;
		}
	}

	.link:hover {
		color: var(--text);
	}
</style>
