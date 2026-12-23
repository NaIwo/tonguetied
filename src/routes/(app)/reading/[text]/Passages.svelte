<script lang="ts">
	// The text of a page. A tap on a word points at it, and so does marking a passage. With the
	// keyboard: arrows go from word to word, Shift with them marks several, Enter opens.
	import { onMount, tick } from 'svelte';
	import Following from '#lib/components/Following.svelte';
	import { bringIntoView, noticeScrolling } from '#lib/in-view.ts';
	import { QUOTE_MAX, type Paragraph, type Passage, type Token } from '#lib/reading.ts';
	import type { WordLevel } from '#lib/words.ts';

	type Props = {
		body: string;
		paragraphs: Paragraph[];
		lang: string;
		rtl: boolean;
		/** The text begins here. */
		opens?: boolean;
		/** Words that are in the vocabulary, by where they start. */
		known: Map<number, string>;
		levels: Map<string, WordLevel>;
		marked: Passage | null;
		/** The sentence that is in. */
		sentence: Passage | null;
		/** The one that is being read aloud. */
		told: Passage | null;
		/** Whether a word is the one that is pointed at, here or in the list. */
		isPointed: (start: number) => boolean;
		onpoint: (start: number | null) => void;
		/** `byKey` tells that the focus should go along. */
		onmark: (passage: Passage | null, byKey: boolean) => void;
	};
	let { body, paragraphs, lang, rtl, opens = false, known, levels, marked, sentence, told, isPointed, onpoint, onmark }: Props = $props();

	let element = $state<HTMLElement>();
	const words = $derived(paragraphs.flatMap(({ tokens }) => tokens.filter(({ isWord }) => isWord)));

	/** The word that can be reached with Tab. None until there is a script to react to it. */
	let current = $state(-1);
	/** Where marking with Shift began. */
	let anchor = $state(-1);
	onMount(() => {
		current = 0;
	});
	const reachable = $derived(words[Math.min(current, words.length - 1)]?.start);

	const between = (from: number, to: number): Passage | null => {
		const [first, last] = [words[Math.min(from, to)], words[Math.max(from, to)]];
		if (!first || !last) return null;
		const text = body.slice(first.start, last.start + last.text.length);
		return text.length <= QUOTE_MAX ? { start: first.start, text } : null;
	};
	const selecting = $derived(anchor >= 0 && anchor !== current ? between(anchor, current) : null);
	const shown = $derived(selecting ?? marked);
	const isIn = (passage: Passage | null, start: number) =>
		passage !== null && start >= passage.start && start < passage.start + passage.text.length;

	/** The better a word is known, the less it stands out: at the end not at all. */
	const levelAt = (start: number) => {
		const level = levels.get(known.get(start) ?? '');
		return level === 'saved' ? 'learning' : level;
	};

	/** What the rest of the text steps back for. */
	const near = $derived(sentence ?? told);
	$effect(noticeScrolling);
	$effect(() => {
		if (!told || !element) return;
		const { start, text } = told;
		const words = [...element.querySelectorAll<HTMLElement>('[data-word]')];
		bringIntoView(words.filter(({ dataset }) => isIn({ start, text }, Number(dataset.word))));
	});

	/** With a mouse: a finger would leave the last one lit. */
	function onpointerover({ target, pointerType }: PointerEvent) {
		if (pointerType !== 'mouse') return;
		const word = target instanceof Element && target.closest<HTMLElement>('[data-word]');
		onpoint(word ? Number(word.dataset.word) : null);
	}

	const wordAt = (target: EventTarget | null) => {
		const place = target instanceof Element && target.closest<HTMLElement>('[data-word]')?.dataset.word;
		return place ? words.findIndex(({ start }) => start === Number(place)) : -1;
	};

	function onclick({ target }: MouseEvent) {
		if (!getSelection()?.isCollapsed) return;
		const index = wordAt(target);
		anchor = -1;
		if (index >= 0) current = index;
		onmark(between(index, index), false);
	}

	async function onkeydown(event: KeyboardEvent) {
		const index = wordAt(event.target);
		if (index < 0 || event.ctrlKey || event.metaKey || event.altKey) return;
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			onmark(selecting ?? between(index, index), true);
			anchor = -1;
			return;
		}
		const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[event.key];
		if (!step) return;
		event.preventDefault();
		if (!event.shiftKey) anchor = -1;
		else if (anchor < 0) anchor = index;
		current = Math.max(0, Math.min(words.length - 1, index + step));
		await tick();
		element?.querySelector<HTMLElement>(`[data-word="${words[current]?.start}"]`)?.focus();
	}

	/** Where on the page an end of the selection is. */
	function placeOf(node: Node | null, offset: number) {
		const parent = node instanceof Element ? node : node?.parentElement;
		const paragraph = parent?.closest<HTMLElement>('[data-start]');
		if (!node || !paragraph || !element?.contains(paragraph)) return null;
		const range = document.createRange();
		range.setStart(paragraph, 0);
		range.setEnd(node, offset);
		return Number(paragraph.dataset.start) + range.toString().length;
	}

	function readSelection() {
		const selection = getSelection();
		if (!selection || selection.isCollapsed) return;
		const ends = [
			placeOf(selection.anchorNode, selection.anchorOffset),
			placeOf(selection.focusNode, selection.focusOffset)
		].filter((place) => place !== null);
		if (ends.length < 2) return;
		const [from, to] = [Math.min(...ends), Math.max(...ends)];
		// Whole words, even if only a part of them was marked.
		const first = words.findIndex(({ start, text }) => start + text.length > from);
		const last = words.findLastIndex(({ start }) => start < to);
		if (first >= 0 && first <= last) onmark(between(first, last), false);
	}

	let timer: ReturnType<typeof setTimeout>;
	let isPressed = false;
	/** Waits until the mouse is let go, or until the finger has stopped, which nobody tells. */
	const onselectionchange = () => {
		clearTimeout(timer);
		if (!isPressed) timer = setTimeout(readSelection, 400);
	};
	const onpointerup = () => {
		isPressed = false;
		onselectionchange();
	};
</script>

<svelte:document
	{onselectionchange}
	onpointerdown={() => (isPressed = true)}
	{onpointerup}
	onpointercancel={() => (isPressed = false)}
/>

{#snippet piece({ start, text, isWord, isSaid }: Token)}<!-- svelte-ignore a11y_no_noninteractive_tabindex --><span
		class={[
			{
				word: isWord,
				spoken: isSaid,
				marked: isIn(shown, start),
				near: isIn(near, start),
				pointed: isWord && isPointed(start)
			},
			levelAt(start)
		]}
		data-word={isWord ? start : undefined}
		role={isWord && start === reachable ? 'button' : undefined}
		tabindex={isWord && start === reachable ? 0 : undefined}>{text}</span
	>{/snippet}

<!-- The words in it take the focus; the text itself is only where their events are handled. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
	class={['text', { opening: opens, focused: sentence, told: told && !sentence }]}
	{lang}
	dir={rtl ? 'rtl' : 'ltr'}
	bind:this={element}
	{onclick}
	{onkeydown}
	{onpointerover}
	onpointerleave={() => onpoint(null)}
>
	{#each paragraphs as { start, isHeading, turn, tokens } (start)}
		{const speech = $derived(start + (turn?.speech ?? 0))}
		<svelte:element
			this={isHeading ? 'h2' : 'p'}
			class={{ turn, other: turn?.side }}
			data-start={start}
			>{#if turn}<span class="who"
					>{#each tokens as token (token.start)}{#if token.start < speech}{@render piece(token)}{/if}{/each}</span
				>{/if}<span class="said"
				>{#each tokens as token (token.start)}{#if token.start >= speech}{@render piece(token)}{/if}{/each}</span
			></svelte:element
		>
	{/each}
	{#if told}
		{const paragraph = $derived(paragraphs.findLast(({ start }) => start <= told.start))}
		<Following
			text={told.text}
			language={lang}
			inside={element?.querySelector(`[data-start="${paragraph?.start}"]`) ?? undefined}
			start={told.start - (paragraph?.start ?? 0)}
		/>
	{/if}
</div>

<style>
	.text {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1em;
		/* About 65 letters. */
		max-width: 38rem;
		font-size: clamp(1.2rem, 0.8rem + 0.5vw, 1.3rem);
		line-height: 1.7;
		overflow-wrap: anywhere;
		-webkit-tap-highlight-color: transparent;
	}

	p,
	h2 {
		white-space: pre-line;
	}

	h2 {
		margin-top: 0.6em;
		font-size: 1.3em;
		line-height: 1.25;
	}

	.turn .said {
		line-height: 1.55;
	}

	/* The colon stays in the text, as places are counted in it. */
	.who > :last-child {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}

	.word {
		border-radius: 0.25em;
		cursor: pointer;
	}

	/* Lines of their own, as the browser would not underline the spaces of an expression. */
	.learning {
		border-bottom: 2px solid var(--accent-lighter);
		border-radius: 0;
		color: var(--accent-lighter);
	}

	.familiar {
		border-bottom: 1.5px dotted var(--muted);
		border-radius: 0;
	}

	@media (hover: hover) {
		.word:hover {
			background: var(--raised);
		}
	}

	.pointed {
		background: var(--raised);
	}

	.other :is(.word:hover, .pointed):not(.marked) {
		background: var(--ground);
	}

	.told span:not(.near, .marked) {
		color: var(--muted);
	}

	.told .near:not(.learning, .marked, .spoken) {
		color: var(--text);
	}

	/* What comes up from the bottom leaves little to see, so the sentence stands out in it. */
	@media (max-width: 71.99rem) {
		.focused span:not(.near, .marked) {
			color: var(--muted);
		}

		.focused .near:not(.learning, .marked, .spoken) {
			color: var(--text);
		}
	}

	.text .marked,
	.text .marked:hover {
		border-color: var(--accent);
		border-radius: 0;
		background: var(--accent);
		color: var(--on-accent);
	}
</style>
