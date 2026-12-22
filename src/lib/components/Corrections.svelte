<script lang="ts">
	// Why something in the message above was corrected. The message itself shows what and where.
	import type { Correction } from '#lib/corrections.ts';
	import Markdown from './Markdown.svelte';

	type Props = {
		corrections: Correction[];
		/** Those that could not be shown in the message. */
		unplaced: Correction[];
		/** The language being learned. */
		lang: string;
		/** The language of the explanations. */
		explainedIn: string;
	};
	let { corrections, unplaced, lang, explainedIn }: Props = $props();
</script>

<ul aria-label="Corrections">
	{#each corrections as correction, index (index)}
		<li>
			<!-- One mistake that the message shows needs no label. -->
			{#if corrections.length > 1 || unplaced.length}
				<p {lang}>
					{#if unplaced.includes(correction)}
						<span class="visually-hidden" lang="en">Wrong:</span>
						<del>{correction.wrong}</del>
						<span class="visually-hidden" lang="en">Right:</span>
					{/if}
					<strong>{correction.right}</strong>
				</p>
			{/if}
			<div lang={explainedIn} dir="auto"><Markdown text={correction.why} boldLang={lang} /></div>
		</li>
	{/each}
</ul>

<style>
	ul {
		display: grid;
		gap: 0.5rem;
		margin: 0.65rem 0 0;
		padding: 0.6rem 0 0;
		border-top: 1px solid var(--line);
		list-style: none;
		font-size: 0.975rem;
		line-height: 1.45;
		overflow-wrap: anywhere;
	}

	p {
		margin: 0;
	}

	strong {
		color: var(--success);
		font-weight: 650;
	}

	div,
	del {
		color: var(--muted);
	}
</style>
