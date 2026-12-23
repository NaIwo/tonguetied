<script lang="ts">
	// What Claude has answered about a passage, or is just writing.
	import Bubble from '#lib/components/Bubble.svelte';
	import Form from '#lib/components/Form.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import { NOTE_NAMES } from '#lib/reading.ts';
	import Phrases from '#lib/components/Phrases.svelte';
	import Sources from '#lib/components/Sources.svelte';
	import type { Note } from '#lib/server/reading/store.ts';
	import type { NoteSoFar } from '#lib/server/reading/writer.ts';

	type Props = {
		to: (action: string) => string;
		note: Note & { phrases: { term: string; isSaved: boolean; use?: string }[] };
		/** Says what kind of answer it is. */
		titled?: boolean;
		page: number;
		live: NoteSoFar | null;
		asking: boolean;
		failure: string | null;
		lang: string;
		explainedIn: string;
	};
	let { to, note, titled = false, page, live, asking, failure, lang, explainedIn }: Props = $props();

	/** Other ways to say something are the list itself, where each can be saved. */
	const isList = $derived(note.kind === 'rephrase' && note.phrases.some(({ use }) => use));
	const text = $derived.by(() => {
		if (note.answer === null) return live?.id === note.id ? live.text : '';
		return isList ? note.answer.replace(/^\s*>.*$/gm, '').trim() : note.answer;
	});
</script>

<div class="answer" aria-busy={!note.answer && asking}>
	{#if titled && note.kind !== 'question'}<h3>{NOTE_NAMES[note.kind]}</h3>{/if}
	{#if note.question}<p class="question" dir="auto">{note.question}</p>{/if}
	{#if text}
		<div lang={explainedIn}><Markdown {text} boldLang={lang} live={!note.answer} /></div>
	{:else if isList}
		<!-- It follows. -->
	{:else if asking}
		<Bubble author="teacher" typing />
		{#if live?.id === note.id && live.isSearching}<p class="muted" role="status">Looking it up…</p>{/if}
	{:else}
		<p class="error" role="alert">{failure ?? 'There is no answer yet.'}</p>
		<Form action={to('noteAgain')}>
			{#snippet children()}
				<input type="hidden" name="page" value={page} />
				<button class="link" name="note" value={note.id}>Try again</button>
			{/snippet}
		</Form>
	{/if}
	<Sources sources={note.sources} />
	{#if note.phrases.length}
		<Phrases phrases={note.phrases} {lang} useLang={explainedIn} from={{ page: String(page), note: note.id }} />
	{/if}
	{#if note.answer}
		<Form action={to('removeNote')}>
			{#snippet children()}
				<input type="hidden" name="page" value={page} />
				<button class="link small" name="note" value={note.id}>Remove</button>
			{/snippet}
		</Form>
	{/if}
</div>

<style>
	.answer {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.7rem;
		font-size: 1rem;
	}

	h3 {
		color: var(--muted);
		font: 600 0.95rem var(--body);
	}

	.question {
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.small {
		color: var(--muted);
		font-size: 0.95rem;
		font-weight: 500;
	}
</style>
