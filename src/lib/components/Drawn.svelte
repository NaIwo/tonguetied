<script lang="ts">
	// A drawing, as on the cover of a text. In a row it is as large as two letters.
	import { DRAWINGS, type Drawing } from '#lib/drawings.ts';

	let { name }: { name: Drawing } = $props();
</script>

<svg viewBox="0 0 24 24" aria-hidden="true"><path d={DRAWINGS[name]} /></svg>

<style>
	svg {
		flex: none;
		width: var(--drawn, 1.7rem);
		height: var(--drawn, 1.7rem);
		fill: none;
		stroke: currentColor;
		stroke-width: 1.35;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
