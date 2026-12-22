<script lang="ts">
	import Markdown from './Markdown.svelte';

	type Props = {
		corrections: { wrong: string; right: string; why: string }[];
		/** The language being learned. */
		lang: string;
		/** The language of the explanations. */
		explainedIn: string;
	};
	let { corrections, lang, explainedIn }: Props = $props();
</script>

<ul aria-label="Corrections">
	{#each corrections as { wrong, right, why }, index (index)}
		<li>
			<p {lang}>
				<span class="visually-hidden" lang="en">Wrong:</span>
				<del>{wrong}</del>
				<span aria-hidden="true">→</span>
				<span class="visually-hidden" lang="en">Right:</span>
				<ins>{right}</ins>
			</p>
			<div lang={explainedIn}><Markdown text={why} boldLang={lang} /></div>
		</li>
	{/each}
</ul>

<style>
	ul {
		display: grid;
		gap: 0.9rem;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 0.975rem;
		overflow-wrap: anywhere;
	}

	p {
		margin: 0;
	}

	div,
	span {
		color: var(--muted);
	}

	del {
		color: var(--error);
	}

	ins {
		color: var(--success);
		font-weight: 650;
		text-decoration: none;
	}
</style>
