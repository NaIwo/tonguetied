<script lang="ts">
	// A part of a guided lesson, as it is shown before anybody is asked about it.
	import type { Languages } from '#lib/components/exercises/kinds.ts';
	import Markdown from '#lib/components/Markdown.svelte';
	import Speak from '#lib/components/Speak.svelte';
	import { labelsIn } from '#lib/explaining.ts';
	import type { GuidePart, GuideRule } from '#lib/learn.ts';
	import Said from './Said.svelte';

	let { part, languages }: { part: GuidePart; languages: Languages } = $props();

	const row = (cells: string[]) => `| ${cells.map((cell) => cell.replaceAll('|', '/')).join(' | ')} |`;
	/** Laid out like every other explanation in the app. */
	function describe({ context, text, table, examples, trap }: GuideRule) {
		const [header = [], ...rows] = table;
		const labels = labelsIn(languages.explained);
		return [
			context && `### ${labels.means}\n${context}`,
			`### ${labels.rule}\n${text}`,
			table.length && [row(header), row(header.map(() => '---')), ...rows.map(row)].join('\n'),
			examples.length && [`### ${labels.examples}`, ...examples.map(({ text, means }) => `> **${text}** ${means}`)].join('\n'),
			trap && `### ${labels.trap}\n${trap}`
		]
			.filter(Boolean)
			.join('\n\n');
	}
	/** So that one hears who says what. */
	const voiceOf = (who: string) =>
		part.is === 'talk' && who !== part.you ? part.voice : part.is === 'talk' && part.voice === 'man' ? 'woman' : 'man';
</script>

{#if part.is === 'phrases'}
	<h2 tabindex="-1">New phrases</h2>
	<Said phrases={part.phrases} {languages} />
{:else if part.is === 'rule'}
	<h2 tabindex="-1" lang={languages.explained} dir="auto">{part.rule.title}</h2>
	<div class="rule" lang={languages.explained} dir="auto">
		<Markdown text={describe(part.rule)} boldLang={languages.learning} />
	</div>
{:else}
	<header class="talk">
		<h2 tabindex="-1">All of it together</h2>
		<Speak
			named
			text=""
			language={languages.learning}
			spoken={part.lines.map(({ who, text }) => ({ text, language: languages.learning, voice: voiceOf(who) }))}
		/>
		<p lang={languages.explained} dir="auto">{part.where}</p>
	</header>
	<ol role="list">
		{#each part.lines as { who, text, means }, index (index)}
			<li class={['turn', { other: who === part.you }]}>
				<b class="who">{who === part.you ? 'You' : who}</b>
				<span class="said">
					<span lang={languages.learning} dir="auto">{text}</span>
					<small lang={languages.native} dir="auto">{means}</small>
				</span>
			</li>
		{/each}
	</ol>
{/if}

<style>
	h2 {
		font-size: 1.75rem;
		line-height: 1.15;
		text-wrap: balance;
	}

	header {
		display: grid;
		gap: 0.35rem;
	}

	.rule {
		font-size: 1.1rem;
	}

	.talk {
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
	}

	.talk p {
		grid-column: 1 / -1;
	}

	ol {
		display: grid;
		gap: 0.8rem;
	}

	.said {
		font-size: 1.15rem;
	}

	small {
		display: block;
		color: var(--muted);
		font-size: 0.95rem;
	}
</style>
