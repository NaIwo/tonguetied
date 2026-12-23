<script lang="ts">
	// What they answered with whole sentences, with what differs put right in it.
	import Marked from '../Marked.svelte';
	import type { Checked } from '#lib/exercises/check.ts';

	let { done, lang }: { done: { checked: Checked }; lang: string } = $props();
	const part = $derived(done.checked.parts[0]);
	/** As the difference would not say what the whole sentence is. */
	const needsWhole = $derived(part && done.checked.result === 'wrong' && part.yours.length !== 1);
</script>

{#if part?.yours.length}
	<p class="said" {lang} dir="auto">
		<span class="visually-hidden" lang="en">You:</span>
		<Marked segments={part.yours} />
	</p>
{/if}
{#if part && needsWhole}
	<p class="whole" {lang} dir="auto">{part.right}</p>
{/if}

<style>
	/* As in a lesson, only what the learner says is a bubble. */
	.said {
		justify-self: end;
		max-width: 92%;
		padding: 0.7rem 1.1rem 0.8rem;
		border-radius: 1.3rem 1.3rem 0.3rem;
		background: var(--raised);
		font-size: 1.15rem;
		overflow-wrap: anywhere;
	}

	.whole {
		color: var(--success);
		font-size: 1.15rem;
		font-weight: 650;
		overflow-wrap: anywhere;
	}
</style>
