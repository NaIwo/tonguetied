<script lang="ts">
	// What came of an exercise, in short: what they wrote, what is right and why.
	import { offIn, piecesOf } from '#lib/exercises/aloud.ts';
	import type { Segment } from '#lib/corrections.ts';
	import type { Shown } from '#lib/server/practice/rounds.ts';
	import Markdown from '../Markdown.svelte';
	import Marked from '../Marked.svelte';
	import type { Languages } from './kinds.ts';

	type Props = { exercise: Shown; languages: Languages };
	let { exercise, languages }: Props = $props();

	const content = $derived(exercise.result ? exercise.exercise : null);
	const parts = $derived(exercise.result ? exercise.checked.parts : []);
	const said = $derived(
		content?.kind === 'aloud' && exercise.result
			? piecesOf(content.text, offIn(content.text, exercise.answer) ?? [])
			: null
	);
	/** What was put into a gap, or what belongs there if nothing was. */
	const put = (at: number): Segment[] => {
		const part = parts[at];
		if (!part) return [];
		if (!part.yours.length) return [{ text: '', right: part.right }];
		const isPlain = part.yours.every(({ right }) => right === undefined);
		return part.result === 'wrong' && isPlain
			? [{ text: part.yours.map(({ text }) => text).join(''), right: part.right }]
			: part.yours;
	};
	/** The sentences to show the answer in. */
	const sentences = $derived.by((): Segment[][] => {
		switch (content?.kind) {
			case 'gap':
				return [[{ text: content.before }, ...put(0), { text: content.after }]];
			case 'fix':
				return [
					content.words.flatMap((word, index) => [
						index === content.wrong ? { text: word, right: parts[1]?.right } : { text: word },
						{ text: ' ' }
					])
				];
			case 'pair':
				return content.sentences.map(({ text }, index) => {
					const [before = '', after = ''] = text.split('___');
					return [{ text: before }, ...put(index), { text: after }];
				});
			case 'reply':
				return [[{ text: content.lines.at(-1)?.text ?? '' }], put(0)];
			default: {
				// Put right in several places it is hard to read, so it is there once more as it should be.
				const isPatchy = put(0).filter(({ right }) => right !== undefined).length > 1;
				return [put(0), ...(isPatchy ? [[{ text: '', right: parts[0]?.right }]] : [])];
			}
		}
	});
	const why = $derived(
		(exercise.result && exercise.checked.reason) || content?.verdict || content?.why || ''
	);
</script>

{#if exercise.result && content}
	<div class="outcome">
		{#if content.kind === 'build' || content.kind === 'say' || (content.kind === 'aloud' && content.meaning)}
			<p class="muted" lang={languages.native} dir="auto">{content.meaning}</p>
		{:else if content.kind === 'change'}
			<p class="muted" lang={languages.learning} dir="auto">{content.source}</p>
		{:else if content.kind === 'guess'}
			<p class="muted" lang={languages.learning} dir="auto">{content.clues.at(-1)}</p>
		{/if}
		{#if said}
			<p class="sentence" lang={languages.learning} dir="auto">
				{#each said as { text, isOff }, index (index)}{#if isOff}<mark>{text}</mark>{:else}{text}{/if}{/each}
			</p>
		{/if}
		{#each said ? [] : sentences as segments, index (index)}
			<p class="sentence" lang={languages.learning} dir="auto"><Marked {segments} /></p>
		{/each}
		<div class="why" lang={languages.explained} dir="auto">
			<Markdown text={why} boldLang={languages.learning} />
		</div>
	</div>
{/if}

<style>
	.outcome {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.45rem;
		overflow-wrap: anywhere;
	}

	.sentence {
		font-size: 1.15rem;
		font-weight: 550;
	}

	mark {
		background: none;
		color: var(--error);
	}

	.why {
		color: var(--muted);
	}
</style>
