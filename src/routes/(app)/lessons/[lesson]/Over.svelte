<script lang="ts">
	// What comes after a talk: what was wrong in it, what to remember, and the next step.
	import Form from '#lib/components/Form.svelte';
	import LearnerMessage from '#lib/components/LearnerMessage.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import Onward from '#lib/components/Onward.svelte';
	import type { PageProps } from './$types';

	type Data = PageProps['data'];
	type Props = Pick<Data, 'wrong' | 'toSave' | 'next' | 'learning'> & {
		summary: string;
		explainedIn: string;
		/** Gets the first heading, to go on from there. */
		onshow: (heading: HTMLElement) => void;
	};
	let { summary, wrong, toSave, next, learning, explainedIn, onshow }: Props = $props();
	/** More of them at once would only discourage. */
	const FEW = 5;
	const [few, rest] = $derived([wrong.slice(0, FEW), wrong.slice(FEW)]);
</script>

{#snippet list(some: typeof wrong)}
	<ul class="mistakes" role="list">
		{#each some as { id, text, corrections } (id)}
			<li>
				<LearnerMessage {text} {corrections} lang={learning.code} rtl={learning.rtl} {explainedIn} />
			</li>
		{/each}
	</ul>
{/snippet}

<section class="panel" aria-label="After the talk" data-message="">
	{#if wrong.length}
		<h2 tabindex="-1" data-next {@attach onshow}>What was wrong</h2>
		{@render list(few)}
		{#if rest.length}
			<details>
				<summary class="link">{rest.length} more</summary>
				{@render list(rest)}
			</details>
		{/if}
		<p class="muted">You can practise this: it is in Practice, under <a href="/practice/new?about=mistakes">Your mistakes</a>.</p>
	{/if}
	<div class="keep">
		{#if wrong.length}
			<h2>To remember</h2>
		{:else}
			<h2 tabindex="-1" data-next {@attach onshow}>To remember</h2>
		{/if}
		<div lang={explainedIn}><Markdown text={summary} boldLang={learning.code} /></div>
		{#if toSave}
			<Form action="?/saveAll">
				{#snippet children()}<button class="chip">Save all to words</button>{/snippet}
			</Form>
		{/if}
	</div>
	<Onward {next}><a class="button quiet" href="/lessons">Back to Talk</a></Onward>
</section>

<style>
	.mistakes,
	.keep {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
		width: 100%;
	}

	.keep {
		gap: 1rem;
	}

	details {
		width: 100%;
	}

	summary {
		width: fit-content;
		padding-block: 0.75rem;
		cursor: pointer;
	}
</style>
