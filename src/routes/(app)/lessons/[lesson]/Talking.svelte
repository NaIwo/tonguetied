<script lang="ts">
	// The lesson while they talk: only what is said right now, large enough to be read at arm's length.
	// Everything that was said before is where they write.
	import type { Snippet } from 'svelte';
	import Bubble from '#lib/components/Bubble.svelte';
	import Face from '#lib/components/Face.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import type { TeacherStyle } from '#lib/teacher-styles.ts';

	type Props = {
		character: TeacherStyle;
		/** What the teacher has said last or is saying now. Empty while they have to wait for it. */
		text: string;
		message: string;
		/** It is still being written. */
		isLive: boolean;
		/** There is more to come, or anything at all. */
		isWaiting: boolean;
		/** What the teacher does. */
		mood: 'talking' | 'listening' | 'thinking' | null;
		/** The language being learned, and that of the teacher's text. */
		lang: string;
		explainedIn: string;
		/** What can be done with the teacher's text. */
		below: Snippet;
		/** What they have said themselves. */
		said: Snippet;
	};
	let { character, text, message, isLive, isWaiting, mood, lang, explainedIn, below, said }: Props = $props();
</script>

<div class="talking">
	<div class="teacher" data-message={message}>
		<div class="face">
			<Face
				{character}
				talking={mood === 'talking'}
				listening={mood === 'listening'}
				thinking={mood === 'thinking'}
			/>
		</div>
		{#if text}
			<div class="text" lang={explainedIn}><Markdown {text} boldLang={lang} live={isLive} /></div>
			{@render below()}
		{:else if isWaiting}
			<Bubble author="teacher" typing />
		{/if}
	</div>
	<!-- What the teacher says is heard. What was wrong is only written here. -->
	<div class="said" aria-live="polite">{@render said()}</div>
</div>

<style>
	.talking,
	.teacher,
	.said {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.1rem;
	}

	.talking {
		gap: 1.75rem;
	}

	.face {
		width: clamp(4.5rem, 20vw, 6.5rem);
	}

	/* On a small phone the words need the room. */
	@media (max-height: 40rem) {
		.face {
			width: 3.4rem;
		}
	}

	/* What is said, and not what there is to see. */
	.text :global(.markdown > p) {
		font: 500 clamp(1.5rem, 6.6vw, 2.1rem) / 1.28 var(--display);
		letter-spacing: -0.012em;
		text-wrap: pretty;
	}

	/* There what was wrong has to be seen, too. */
	@media (max-height: 40rem) and (max-width: 40rem) {
		.talking {
			gap: 1.1rem;
		}

		.text :global(.markdown > p) {
			font-size: 1.2rem;
		}
	}

	.text :global(.markdown > p strong) {
		font-weight: 750;
	}

	.said {
		gap: 0.6rem;
	}

	.said:empty {
		display: none;
	}

	@media (min-width: 64rem) {
		.talking {
			grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
			gap: 3.5rem;
		}

		.talking:has(.said:empty) {
			grid-template-columns: minmax(0, 1fr);
		}

		.said {
			margin-top: 7.6rem;
		}
	}
</style>
