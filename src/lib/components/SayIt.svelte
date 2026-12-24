<script lang="ts">
	// Beside "Listen": opens the sheet to say something. Only there for those who can be judged.
	import { page } from '$app/state';
	import { SAID_MAX } from '#lib/pronunciation.ts';
	import { say, type ToSay } from '#lib/say.svelte.ts';
	import { speakable } from '#lib/speech.ts';
	import Icon from './Icon.svelte';

	let { text, language, meaning, model }: ToSay = $props();

	function open({ currentTarget }: MouseEvent & { currentTarget: HTMLElement }) {
		// Safari does not do it by itself, and then the focus would have nowhere to go back to.
		currentTarget.focus();
		// As it is read out: "robić / zrobić" is two words, and nobody says the slash.
		say.open = { text: speakable(text), language, ...(meaning && { meaning }), ...(model && { model }) };
	}

	/** There is nothing to press without JavaScript. */
	let isAlive = $state(false);
	$effect(() => {
		isAlive = true;
	});
</script>

{#if isAlive && page.data.listens && text.trim() && text.length <= SAID_MAX}
	<button
		type="button"
		class="round"
		aria-haspopup="dialog"
		aria-label="Say it: {text.length > 60 ? `${text.slice(0, 60)}…` : text}"
		onclick={open}
	>
		<Icon name="microphone" />
	</button>
{/if}

<style>
	.round {
		color: inherit;
	}
</style>
