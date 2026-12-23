<script lang="ts">
	// One side of a flashcard. The same markup is in the templates for Anki, see words/export.ts.
	import '#lib/cards/base.css';
	import '#lib/cards/blueprint.css';
	import '#lib/cards/ink.css';
	import '#lib/cards/midnight.css';
	import '#lib/cards/moss.css';
	import '#lib/cards/orbit.css';
	import '#lib/cards/paper.css';
	import '#lib/cards/poster.css';
	import '#lib/cards/tongue.css';
	import type { CardDesign } from '#lib/card-designs.ts';
	import { highlight, sizeOf, type CardText } from '#lib/cards/face.ts';
	import SayIt from './SayIt.svelte';
	import Speak from './Speak.svelte';
	import type { Direction } from '#lib/words.ts';

	type Props = {
		word: CardText;
		direction: Direction;
		side: 'front' | 'back';
		design: CardDesign;
		/** The languages of the word and of its meaning. */
		lang: string;
		native: string;
		/** Whether it can be listened to. */
		speak?: boolean;
	};
	let { word, direction, side, design, lang, native, speak = false }: Props = $props();

	const term = $derived({ text: word.term, lang });
	const meaning = $derived({ text: word.meaning, lang: native });
	const asked = $derived(direction === 'recognise' ? term : meaning);
	const answer = $derived(direction === 'recognise' ? meaning : term);
</script>

{#snippet listen(text: string, meaning = '')}{#if speak}{' '}<Speak {text} language={lang} />{#if side === 'back'}<SayIt
				{text}
				language={lang}
				meaning={{ text: meaning, language: native }}
			/>{/if}{/if}{/snippet}

<div class="tt tt-{design}">
	{#if side === 'front'}
		<div class={['tt-card', 'tt-front', sizeOf(word)]}>
			<div class="tt-big" lang={asked.lang} dir="auto">
				{asked.text}{#if asked === term}{@render listen(word.term)}{/if}
			</div>
		</div>
	{:else}
		<div class={['tt-card', 'tt-back', sizeOf(word)]}>
			<div class="tt-asked" lang={asked.lang} dir="auto">
				{asked.text}{#if asked === term}{@render listen(word.term)}{/if}
			</div>
			<div class="tt-big" lang={answer.lang} dir="auto">
				{answer.text}{#if answer === term}{@render listen(word.term, word.meaning)}{/if}
			</div>
			{#if word.example}
				<div class="tt-example" dir="auto">
					<div {lang}>
						{#each highlight(word.example, word.term) as { text, isWord }, index (index)}{#if isWord}<b
									>{text}</b
								>{:else}{text}{/if}{/each}{@render listen(word.example, word.exampleMeaning)}
					</div>
					{#if word.exampleMeaning}<span lang={native} dir="auto">{word.exampleMeaning}</span>{/if}
				</div>
			{/if}
			{#if word.note}<div class="tt-note" lang={native} dir="auto">{word.note}</div>{/if}
		</div>
	{/if}
</div>

<style>
	/* In the line of what it reads, without making that line any higher. */
	.tt-card :global(button) {
		margin: -0.8rem -0.6rem -0.8rem -0.3rem;
		vertical-align: middle;
	}
</style>
