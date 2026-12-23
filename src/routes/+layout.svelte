<script lang="ts">
	import '@fontsource-variable/onest/wght.css';
	import '@fontsource-variable/gabarito/wght.css';
	import '../app.css';
	import { onMount, tick } from 'svelte';
	import { browser } from '$app/env';
	import { takeBackEarly } from '#lib/early.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Now, as the page is still as they have left it.
	const doAgain = browser ? takeBackEarly() : null;
	onMount(() => void tick().then(doAgain));
</script>

{@render children()}
