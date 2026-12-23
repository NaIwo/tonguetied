<script lang="ts">
	import { focusOnComputer } from './fields.ts';
	import type { KindProps } from './kinds.ts';
	import Letters from './Letters.svelte';
	import Tiles from './Tiles.svelte';
	import Written from './Written.svelte';

	let { asked, done, languages, hear }: KindProps<'dictation'> = $props();
	const lang = $derived(languages.learning);
</script>

{#if done}
	<Written {done} {lang} />
	{@render hear?.(asked.line, 'meaning')}
{:else}
	{@render hear?.(asked.line)}
	{#if asked.tiles.length}
		<Tiles tiles={asked.tiles} label="Words" result="What you hear" {lang} />
	{:else}
		<div class="text">
			<textarea
				name="answer"
				rows="3"
				maxlength="300"
				{lang}
				dir="auto"
				aria-label="What you hear"
				autocomplete="off"
				autocapitalize="off"
				spellcheck="false"
				enterkeyhint="go"
				{@attach focusOnComputer}
			></textarea>
			<Letters {lang} />
		</div>
	{/if}
{/if}

<style>
	textarea {
		font-size: 1.2rem;
		resize: none;
	}

	@media (max-height: 42rem) {
		textarea {
			min-height: 3.5rem;
			field-sizing: content;
		}
	}
</style>
