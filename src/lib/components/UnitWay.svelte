<script lang="ts">
	// What starts one of the ways into a topic, or into anything without one. What is there already is
	// opened instead.
	import type { Snippet } from 'svelte';
	import type { ClassValue } from 'svelte/elements';
	import type { Way } from '#lib/server/ways.ts';
	import { STEPS } from '#lib/steps.ts';
	import { talk } from '#lib/talk.svelte.ts';
	import Form from './Form.svelte';

	type Props = {
		way: Way;
		unit: string | null;
		href?: string | null;
		/** A lesson in which they talk instead of writing. */
		aloud?: boolean;
		looks?: ClassValue;
		children: Snippet<[pending: boolean]>;
	};
	let { way, unit, href = null, aloud = false, looks = 'button', children: inside }: Props = $props();

	const onclick = () => {
		if (aloud) talk.begin();
	};
</script>

{#if href}
	<!-- Opened by the mouse passing over it, it would no longer be new. -->
	<a class={looks} href={aloud ? `${href}?aloud` : href} {onclick} data-sveltekit-preload-data="tap">{@render inside(false)}</a>
{:else}
	<Form action="{STEPS[way].action}{aloud ? '&aloud' : ''}">
		{#snippet children(pending)}
			{#if unit}<input type="hidden" name="unit" value={unit} />{/if}
			<button class={looks} {onclick}>{@render inside(pending)}</button>
		{/snippet}
	</Form>
{/if}
