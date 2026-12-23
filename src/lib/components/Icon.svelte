<script lang="ts">
	import { ICONS, type IconName } from '#lib/icons.ts';

	let { name }: { name: IconName } = $props();
</script>

<svg viewBox="0 0 24 24" aria-hidden="true" class={{ thick: name === 'more' }}>
	<path d={ICONS[name]} />
</svg>

<style>
	svg {
		flex: none;
		width: 1.25em;
		height: 1.25em;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.thick {
		stroke-width: 3.2;
	}
</style>
