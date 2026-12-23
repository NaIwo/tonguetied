<script lang="ts">
	// Reads a text aloud. Not there without JavaScript, or when nobody can read the language.
	import { linesOf, speakable } from '#lib/speech.ts';
	import { player } from '#lib/voice.svelte.ts';
	import Icon from './Icon.svelte';

	let { text, language }: { text: string; language: string } = $props();

	const lines = $derived(linesOf(text, language).map((text) => ({ text, language })));
	const state = $derived(player.lines === lines ? player.state : 'idle');
	const isOn = $derived(state === 'waiting' || state === 'playing');
	const said = $derived(speakable(text));

	$effect(() => {
		const own = lines;
		return () => {
			if (player.lines === own) player.stop();
		};
	});
</script>

{#if lines.length && player.can(language)}
	<button
		type="button"
		class={['round', state]}
		aria-label={isOn
			? 'Stop'
			: state === 'failed'
				? 'This cannot be read aloud now. Try again'
				: `Listen: ${said.length > 60 ? `${said.slice(0, 60)}…` : said}`}
		aria-busy={state === 'waiting'}
		onclick={() => (isOn ? player.stop() : player.play(lines))}
	>
		<Icon name={isOn ? 'stop' : state === 'failed' ? 'mute' : 'speak'} />
	</button>
{/if}

<style>
	.round {
		position: relative;
		color: inherit;
	}

	.playing {
		color: var(--accent);
	}

	@keyframes turn {
		to {
			rotate: 1turn;
		}
	}

	@keyframes appear {
		from {
			opacity: 0;
		}
	}

	/* Most sounds are there at once, and nothing should flash then. */
	.waiting::after {
		position: absolute;
		inset: 0.3rem;
		border: 2px solid currentColor;
		border-top-color: transparent;
		border-radius: 50%;
		animation:
			turn 0.9s linear infinite,
			appear 0.2s 0.2s backwards;
		content: '';
	}
</style>
