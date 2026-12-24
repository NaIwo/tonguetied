<script lang="ts">
	// One exercise, whatever its kind: the question, one button at the bottom that first checks and
	// then goes on, and what was right and why. It posts to these actions of its page:
	//   ?/answer (number, the answer, helped, skip)   ?/hint (number)   ?/dispute (number)
	//   ?/later, when there is something to be said aloud
	import { tick, type Component } from 'svelte';
	import { hideAnswer } from '#lib/exercises/ask.ts';
	import {
		LISTENING_KINDS,
		PRACTICE_KINDS,
		type AnswerMode,
		type ExerciseKind,
		type Result
	} from '#lib/exercises/types.ts';
	import { labelsIn } from '#lib/explaining.ts';
	import type { Shown } from '#lib/server/practice/rounds.ts';
	import Form from '../Form.svelte';
	import Markdown from '../Markdown.svelte';
	import Speak from '../Speak.svelte';
	import Aloud from './Aloud.svelte';
	import Build from './Build.svelte';
	import Change from './Change.svelte';
	import Details from './Details.svelte';
	import Dictation from './Dictation.svelte';
	import { goTo, isWritten, missingIn, nextEmpty } from './fields.ts';
	import Fix from './Fix.svelte';
	import Gap from './Gap.svelte';
	import Guess from './Guess.svelte';
	import type { Hear, KindProps, Languages } from './kinds.ts';
	import Missing from './Missing.svelte';
	import Pair from './Pair.svelte';
	import Question from './Question.svelte';
	import Reply from './Reply.svelte';
	import { rightAnswer, translated } from './right.ts';
	import Say from './Say.svelte';
	import Spot from './Spot.svelte';

	type Props = {
		exercise: Shown;
		mode: AnswerMode;
		languages: Languages;
		/** The title of the page. A kind with the same name does not say it once more. */
		title?: string;
		/** Why it was not taken, or why nobody could look at it again. */
		error?: string;
		/** Where it goes on. */
		next: { href: string; name: string; onclick?: (event: MouseEvent) => void };
		/** The address of an action, when the page has something else in its address. */
		to?: (action: string) => string;
		/** Needed when it is about something to listen to. */
		hear?: Hear;
		/** Where they can look once more at what it asks about. */
		look?: string | undefined;
		/** The guided lesson behind it, for whoever got it wrong. */
		lesson?: string | undefined;
	};
	let { exercise, mode, languages, title, error, next, hear, look, lesson, to = (action) => `?/${action}` }: Props = $props();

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
		spot: Spot,
		aloud: Aloud
	};
	const NAMES = new Map<ExerciseKind, string>(
		[...PRACTICE_KINDS, ...LISTENING_KINDS].map(({ kind, name }) => [kind, name])
	).set('question', 'Question');

	const VERDICTS: Record<Result, string> = {
		right: 'Right',
		close: 'Right, but for the spelling',
		wrong: 'Not quite'
	};

	const done = $derived(exercise.result ? exercise : null);
	const asked = $derived(exercise.result ? hideAnswer(exercise.exercise, mode) : exercise.asked);
	const Kind = $derived(COMPONENTS[asked.kind] as Component<KindProps<ExerciseKind>>);
	const name = $derived.by(() => {
		if (asked.kind === 'build' && asked.isWord) return 'Build the word';
		if (asked.kind === 'question' && asked.isPhrase) return 'What does it mean?';
		// Nobody has said anything yet.
		if (asked.kind === 'reply' && !asked.lines.length && asked.line === undefined) return 'What do you say?';
		return NAMES.get(asked.kind) ?? '';
	});
	const rightLang = $derived(
		asked.kind !== 'question' ? languages.learning : asked.isPhrase ? languages.native : languages.explained
	);
	const isAloud = $derived(asked.kind === 'aloud');
	const canHelp = $derived(!exercise.result && exercise.canHelp);

	let box = $state<HTMLElement>();
	let outcome = $state<HTMLElement>();
	let bar = $state<HTMLElement>();
	const main = () => box?.querySelector<HTMLElement>('[data-main]');

	/** Whether every part has an answer. */
	let isReady = $state(false);
	/** The button comes to the bottom of a low screen once something is picked, as only it is left. */
	let isPicked = $state(false);
	$effect(() => {
		const form = box?.querySelector('form');
		if (done || !form) return;
		const look = async () => {
			// Tiles put what is tapped into the form only then.
			await tick();
			isReady = missingIn(form) === null;
			isPicked = isReady && !form.querySelector('[type="text"], textarea, .bank, [type="checkbox"]');
		};
		void look();
		const events = ['input', 'change', 'click'];
		for (const event of events) form.addEventListener(event, look);
		return () => {
			for (const event of events) form.removeEventListener(event, look);
		};
	});

	/** How long two quick taps may take, in milliseconds. */
	const TWO_TAPS = 400;
	/** The second one is not for the button that has come in between, so that one waits. */
	let isTapped = $state(false);
	let calm: ReturnType<typeof setTimeout> | undefined;
	function tapped() {
		clearTimeout(calm);
		isTapped = true;
		calm = setTimeout(() => (isTapped = false), TWO_TAPS);
	}
	/** The one that has been on the page without an answer. */
	let open = 0;
	let wasAnswered = false;
	$effect(() => {
		if (!done) {
			// It has taken the place of another one. The keyboard goes on with it.
			if (open === 0 && wasAnswered && !box?.contains(document.activeElement))
				box?.querySelector('h2')?.focus({ preventScroll: true });
			open = exercise.number;
		} else if (open === exercise.number) {
			open = 0;
			wasAnswered = true;
			bar?.scrollIntoView({ block: 'nearest' });
			outcome?.scrollIntoView({ block: 'nearest' });
		}
	});

	/** The numbers pick, Enter does what the button at the bottom does. */
	function onkeydown(event: KeyboardEvent) {
		const { key, target } = event;
		if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
		if (key === 'Enter') {
			// Enter also confirms a word in Japanese and similar keyboards.
			if (event.isComposing || event.keyCode === 229) return;
			// Not on what somebody has gone to with the keyboard, to press it.
			const own = target instanceof Element && target.closest('a, button, summary');
			if (own && own.matches(':focus-visible')) return;
			event.preventDefault();
			const following = isWritten(target) && box?.contains(target) && nextEmpty(target);
			if (following) following.focus();
			else main()?.click();
		} else if (/^[1-9]$/.test(key) && !isWritten(target) && !done) {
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

	/** An answer with something missing is not sent by mistake. To give up there is another button. */
	function check(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		const { form } = event.currentTarget;
		const empty = form && missingIn(form);
		if (!empty) return tapped();
		event.preventDefault();
		goTo(form, empty);
	}
</script>

<svelte:window {onkeydown} />

<div class={['exercise', { aloud: isAloud, answered: done, picked: isPicked }]} bind:this={box}>
	{#key exercise.number}
		<h2 class={{ 'visually-hidden': name === title }} tabindex="-1">{name}</h2>
		<Form action={to('answer')}>
			{#snippet children(pending)}
				<input type="hidden" name="number" value={exercise.number} />
				<div class="question"><Kind {asked} {done} {languages} {hear} /></div>
				{#if !done}
					{#if error}<p class="error" role="alert">{error}</p>{/if}
					<div class="bar">
						{#if !isAloud}
							<!-- First, as it is what Enter presses without a script. -->
							<button class={['button', 'try', { quiet: !isReady }]} data-main onclick={check}>
								{pending ? 'Checking…' : 'Check'}
							</button>
						{/if}
						<div class="help">
							{#if look}<a class="link" href={look}>Look again</a>{/if}
							{#if canHelp && !exercise.result && !exercise.hint}
								<button class="link" formaction={to('hint')}>Hint</button>
							{/if}
							<p class="hint" role="status">
								{#if !exercise.result && exercise.hint}
									<span class="muted">Hint</span>
									<b lang={languages.learning}>{exercise.hint}</b>
								{/if}
							</p>
							{#if isAloud}
								<button class="link skip" formaction={to('later')}>Can’t talk now</button>
							{:else}
								<button class="link skip" name="skip" value="1" onclick={tapped}>I don’t know</button>
							{/if}
						</div>
					</div>
				{/if}
			{/snippet}
		</Form>
	{/key}

	<div class="outcome" role="status" bind:this={outcome}>
		{#if done && isAloud}
			<!-- What came of it is beside the microphone. -->
			{#if error}<p class="error" role="alert">{error}</p>{/if}
		{:else if done}
			{const { checked, exercise: content, result, answer } = $derived(done)}
			{const right = $derived(rightAnswer(content))}
			<div class="verdict" tabindex="-1" data-next>
				{#if answer.trim()}
					<p class={result}>{VERDICTS[result]}</p>
				{/if}
				{#if result === 'wrong'}
					<p class="visually-hidden">Right answer: <span lang={rightLang}>{right}</span></p>
				{/if}
				{#if !hear && asked.kind !== 'question'}<Speak text={right} language={languages.learning} />{/if}
			</div>
			{#if checked.parts[0]?.isMoved}
				<p>The usual order: <span lang={languages.learning}>{checked.parts[0].right}</span></p>
			{/if}
			{#if result === 'wrong' && translated(content, answer)}
				<div lang={languages.native} dir="auto">
					<Markdown text={translated(content, answer)} boldLang={languages.learning} />
				</div>
			{/if}
			{#each [checked.reason, content.verdict ?? content.why].filter(Boolean) as reason, index (index)}
				<div lang={languages.explained} dir="auto">
					<Markdown text={reason} boldLang={languages.learning} />
				</div>
			{/each}
			{#if result === 'wrong' && content.more && !content.verdict}
				{const { rule, said, meaning } = $derived(content.more)}
				{const labels = $derived(labelsIn(languages.explained))}
				<div lang={languages.explained} dir="auto">
					<Markdown
						text={[rule && `### ${labels.rule}\n${rule}`, said && `### ${labels.examples}\n> **${said}** ${meaning}`].filter(Boolean).join('\n')}
						boldLang={languages.learning}
					/>
				</div>
			{/if}
			{#if result === 'wrong' && lesson}<p><a class="link" href={lesson}>Look again</a></p>{/if}
			{#if error}<p class="error" role="alert">{error}</p>{/if}
		{/if}
	</div>
	{#if done}
		<div class="bar" bind:this={bar}>
			{#if isTapped}
				<span class="button quiet" aria-hidden="true">{next.name}</span>
			{:else}
				<a class="button" href={next.href} data-main data-next={isAloud || undefined} onclick={next.onclick}>
					{next.name}
				</a>
			{/if}
			{#if done.canDispute}
				<div class="help">
					<Form action={to('dispute')}>
						{#snippet children(pending)}
							<input type="hidden" name="number" value={exercise.number} />
							<button class="link">{pending ? 'Looking again…' : isAloud ? 'I said it right' : 'Mine is right too'}</button>
						{/snippet}
					</Form>
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	/* It takes the room a page leaves it, so that the button stays where the thumb is. `--dock` is
	   what else the page keeps at the bottom. */
	.exercise {
		/* What the buttons cover. */
		--bar: 9.5rem;

		display: flex;
		flex: 1;
		flex-direction: column;
	}

	.exercise > :global(form:first-of-type) {
		align-content: start;
	}

	.exercise > :global(form:has(.bar)) {
		flex: 1;
		grid-template-rows: 1fr auto;
	}

	h2 {
		margin-bottom: 0.75rem;
		color: var(--muted);
		font: 600 1rem / 1.4 var(--body);
		letter-spacing: 0;
	}

	.question {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.25rem;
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
	.outcome,
	.question :global(:is(input, textarea, button)) {
		scroll-margin-block: 1rem calc(var(--bar) + var(--dock, 0rem));
	}

	.outcome:not(:empty) {
		display: grid;
		gap: 0.35rem;
		margin-top: 1.25rem;
		padding-top: 1rem;
		border-top: 1px solid var(--separator);
		overflow-wrap: anywhere;
	}

	.verdict {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		font: 700 1.3rem / 1.3 var(--display);
		color: var(--success);
	}

	.verdict:focus-visible {
		outline: none;
	}

	.verdict .wrong {
		color: var(--error);
	}

	.verdict :global(button) {
		margin-block: -0.4rem;
		color: var(--text);
	}

	.bar {
		position: sticky;
		z-index: 1;
		bottom: var(--dock, 0rem);
		display: grid;
		gap: 0.35rem;
		margin-top: auto;
		padding-block: 0.25rem calc(0.75rem + env(safe-area-inset-bottom));
		background: var(--ground);
	}

	/* What goes on below it fades out. There is room for it at the end. */
	.bar::before {
		position: absolute;
		inset: auto 0 100%;
		height: 1.5rem;
		background: linear-gradient(transparent, var(--ground));
		content: '';
		pointer-events: none;
	}

	.question,
	.outcome:not(:empty) {
		padding-bottom: 1.25rem;
	}

	.answered .question {
		padding-bottom: 0;
	}

	/* What is to be said has the room, and the microphone stays where it is. */
	.aloud > :global(form:first-of-type) {
		flex: 1;
		grid-template-rows: 1fr auto;
	}

	.aloud .question {
		align-content: stretch;
		padding-bottom: 0;
	}

	.help {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 1.25rem;
		order: -1;
	}

	.hint:empty {
		display: contents;
	}

	.link {
		color: var(--muted);
	}

	.link:hover {
		color: var(--text);
	}

	.skip {
		margin-inline-start: auto;
	}

	/* All in one row where there is less room, if it fits. */
	@media (max-height: 42rem) {
		.exercise {
			--bar: 5rem;
		}
	}

	@media (max-height: 42rem) and (max-width: 29.99rem) {
		.bar {
			display: flex;
			flex-wrap: wrap-reverse;
			align-items: center;
			justify-content: end;
			gap: 0 1rem;
		}

		.bar .button {
			flex: 1 1 auto;
		}

		.help {
			order: 0;
		}
	}

	/* Where the content needs the room, or a keyboard has taken it, the buttons come after it. */
	@media (max-height: 26rem) {
		.exercise:not(.answered, .picked) {
			--bar: 1rem;
		}

		.exercise:not(.answered, .picked) .bar {
			position: relative;
			bottom: 0;
			gap: 0;
			padding-bottom: 0.4rem;
		}

		.question {
			padding-bottom: 0;
		}

		/* Fades out what goes on below the screen. */
		.exercise:not(.answered, .picked)::after {
			position: sticky;
			bottom: var(--dock, 0rem);
			height: 2.5rem;
			margin-top: -2.5rem;
			background: linear-gradient(transparent, var(--ground));
			content: '';
			pointer-events: none;
		}
	}

	/* Next to each other, and on computers right under the content. */
	@media (min-width: 64rem), (max-height: 42rem) and (min-width: 30rem) {
		.bar {
			grid-template-columns: auto 1fr;
			align-items: center;
			gap: 1.25rem;
		}

		.bar .button {
			min-width: 9rem;
		}

		.help {
			order: 0;
		}
	}

	@media (max-width: 63.99rem) and (min-height: 42.01rem) {
		.aloud .bar {
			align-content: end;
			min-height: 7.1rem;
		}
	}

	@media (min-width: 64rem) {
		.exercise {
			flex: none;
		}
	}

	/* It does not find out about answers then. */
	@media (scripting: none) {
		.try {
			background: var(--accent);
			color: var(--on-accent);
		}
	}
</style>
