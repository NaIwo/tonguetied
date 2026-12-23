<script lang="ts">
	// Reads a text aloud. Not there without JavaScript, or when nobody can read the language.
	import { linesOf, speakable, type Spoken } from '#lib/speech.ts';
	import { player } from '#lib/voice.svelte.ts';
	import Icon from './Icon.svelte';

	type Props = {
		text: string;
		language: string;
		/** A voice of ElevenLabs to try out. */
		as?: { id: string; name: string };
		/** Its sound, if it is somewhere already. */
		model?: Spoken | undefined;
		/** Its sentences and who says them, if that is known. */
		spoken?: Spoken[];
		/** With a word on it. */
		named?: boolean;
	};
	let { text, language, as, model, spoken, named = false }: Props = $props();

	const own = $derived(linesOf(text, language).map((text): Spoken => ({ text, language, ...(as && { as: as.id }) })));
	/** Only new when they say something else, as other lines stop the sound: a page gets its data again and again. */
	const written = $derived(JSON.stringify(model ? [model] : (spoken ?? own)));
	const lines = $derived(JSON.parse(written) as Spoken[]);
	const state = $derived(player.lines === lines ? player.state : 'idle');
	const isOn = $derived(state === 'waiting' || state === 'playing');
	const said = $derived(as?.name ?? speakable(text));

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
		class={[named ? 'chip' : 'round', state]}
		aria-label={isOn
			? 'Stop'
			: state === 'failed'
				? 'This cannot be read aloud now. Try again'
				: `Listen: ${said.length > 60 ? `${said.slice(0, 60)}…` : said}`}
		aria-busy={state === 'waiting'}
		onclick={() => (isOn ? player.stop() : player.play(lines))}
	>
		<Icon name={isOn ? 'stop' : state === 'failed' ? 'mute' : 'speak'} />{#if named}{isOn ? 'Stop' : 'Listen'}{/if}
	</button>
{/if}

<style>
	.round {
		position: relative;
		color: inherit;
	}

	.round.playing {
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
	.round.waiting::after {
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
