<script lang="ts">
	// How fast it is played: a tap makes it slower, and from the slowest as fast as they like it best.
	import { speedName } from '#lib/speech.ts';
	import type { Tape } from '#lib/tape.svelte.ts';
	import { player } from '#lib/voice.svelte.ts';

	let { tape, usual }: { tape: Tape; usual: number } = $props();
</script>

<button
	type="button"
	class="round"
	aria-label="Speed: {player.speed} percent"
	onclick={() => tape.slow(usual)}>{speedName(player.speed)}</button
>

<style>
	.round {
		justify-self: start;
		width: auto;
		min-width: 3rem;
		height: 3rem;
		margin-inline-start: -0.5rem;
		color: var(--text);
		font: 650 1rem var(--body);
		font-variant-numeric: tabular-nums;
	}

	@media (scripting: none) {
		.round {
			display: none;
		}
	}
</style>
