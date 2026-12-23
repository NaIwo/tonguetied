<script lang="ts">
	import type { KindProps } from './kinds.ts';
	import Letters from './Letters.svelte';
	import Written from './Written.svelte';

	let { asked, done, languages, hear }: KindProps<'dictation'> = $props();

	/** It is one line, however long, so Enter does here what it does everywhere else. */
	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return;
		event.preventDefault();
		document.querySelector<HTMLElement>('[data-main]')?.click();
	}
</script>

{#if done}
	<Written {done} lang={languages.learning} />
	{@render hear?.(asked.line, 'meaning')}
{:else}
	{@render hear?.(asked.line)}
	<div class="text">
		<textarea
			name="answer"
			rows="3"
			maxlength="300"
			lang={languages.learning}
			dir="auto"
			aria-label="What you hear"
			autocomplete="off"
			autocapitalize="off"
			spellcheck="false"
			enterkeyhint="go"
			{onkeydown}
		></textarea>
		<Letters lang={languages.learning} />
	</div>
{/if}

<style>
	textarea {
		font-size: 1.2rem;
		resize: none;
	}
</style>
