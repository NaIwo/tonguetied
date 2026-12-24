<script lang="ts">
	// The page of something while there is nothing of it yet. `Meanwhile` goes below it.
	import type { ComponentProps } from 'svelte';
	import { page } from '$app/state';
	import type { Making } from '#lib/making.ts';
	import Face from './Face.svelte';
	import Progress from './Progress.svelte';

	type Props = {
		/** "8 exercises". */
		what: string;
		making: Making;
		live?: ComponentProps<typeof Progress>['live'];
		/** What they can do meanwhile. */
		then?: string;
		/** The place it belongs to. */
		back: { href: string; name: string };
	};
	let { what, making, live, then = 'You can leave this page, I will tell you.', back }: Props = $props();
</script>

<section aria-labelledby="wait-title">
	<div class="face"><Face character={page.data.character} thinking /></div>
	<h2 id="wait-title">On it: {what}</h2>
	<div class="when" role="status"><Progress {making} {live} {then} /></div>
	<a class="button quiet wide" href={back.href}>Back to {back.name}</a>
</section>

<style>
	section,
	.when {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
	}

	.face {
		width: 5.25rem;
	}

	h2 {
		font-size: 1.75rem;
		line-height: 1.15;
	}

	.when {
		font-size: 1.1rem;
	}

	.when > :global(p) {
		color: var(--text);
	}
</style>
