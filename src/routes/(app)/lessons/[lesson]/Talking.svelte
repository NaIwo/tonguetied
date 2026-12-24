<script lang="ts" module>
	/** What is going on, which one has to see at a glance. */
	export type Mood = 'opening' | 'turn' | 'hearing' | 'waiting' | 'thinking' | 'speaking' | 'paused' | 'idle';
</script>

<script lang="ts">
	// The lesson while they talk: whose turn it is, and what is said right now, large enough to be read at
	// arm's length. Everything that was said before is where they write.
	import type { Snippet } from 'svelte';
	import Bubble from '#lib/components/Bubble.svelte';
	import Face from '#lib/components/Face.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import type { TeacherStyle } from '#lib/teacher-styles.ts';

	type Props = {
		character: TeacherStyle;
		/** What the teacher has said last or is saying now. */
		text: string;
		message: string;
		/** It is still being written. */
		isLive: boolean;
		/** They have answered it. */
		isOld: boolean;
		mood: Mood;
		/** What is going on, in words. */
		status: string;
		/** What of that has to be said to those who do not see it, and only what was not heard. */
		news: string;
		/** How loud they are, from 0 to 1. */
		level: number;
		/** The language being learned, and that of the teacher's text. */
		lang: string;
		explainedIn: string;
		/** What can be done with the teacher's text. */
		below: Snippet;
		/** What they have said themselves. */
		said: Snippet;
	};
	let { character, text, message, isLive, isOld, mood, status, news, level, lang, explainedIn, below, said }: Props = $props();

	const isHearing = $derived(mood === 'hearing' || mood === 'waiting');
</script>

<div class="talking">
	<div class="teacher" data-message={message}>
		<div class={['face', mood]} style:--level={isHearing ? level.toFixed(2) : 0}>
			<Face
				{character}
				talking={mood === 'speaking'}
				listening={isHearing || mood === 'turn'}
				thinking={mood === 'thinking'}
			/>
		</div>
		{#if status}<p class="status" aria-hidden="true">{status}</p>{/if}
		<p class="visually-hidden" role="status">{news}</p>
		{#if text}
			<div class={{ text: true, old: isOld }} lang={explainedIn}>
				<Markdown {text} boldLang={lang} live={isLive} />
			</div>
			{@render below()}
		{:else if mood === 'thinking'}
			<Bubble author="teacher" typing />
		{/if}
	</div>
	<!-- What the teacher says is heard. What was wrong is only written here, but a microphone that is open
	     would take a screen reader for somebody who speaks. -->
	<div class="said" aria-live={mood === 'idle' ? 'polite' : 'off'}>{@render said()}</div>
</div>

<style>
	.talking,
	.teacher,
	.said {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1rem;
	}

	.talking {
		gap: 1.75rem;
		width: min(100%, 44rem);
		margin-inline: auto;
	}

	.face {
		position: relative;
		isolation: isolate;
		justify-self: center;
		width: clamp(5.5rem, 19vh, 10rem);
		margin-block: 1.6rem 1rem;
		transition: opacity 0.2s;
	}

	/* It listens as long as this is there, and grows with what it hears. */
	.face::before {
		position: absolute;
		z-index: -1;
		inset: -14%;
		border-radius: 50% 50% 50% 18%;
		background: var(--raised);
		opacity: 0;
		scale: calc(1 + 0.15 * var(--level));
		transition:
			scale 0.1s linear,
			opacity 0.2s;
		content: '';
	}

	.face:is(.turn, .hearing, .waiting)::before {
		opacity: 1;
	}

	@keyframes breathe {
		50% {
			scale: 1.07;
		}
	}

	.turn::before {
		animation: breathe 2.6s ease-in-out infinite;
	}

	.face:is(.paused, .opening) {
		opacity: 0.45;
	}

	.status {
		/* Above the ring, whatever its size. */
		position: relative;
		color: var(--muted);
		font-weight: 600;
		line-height: 1.5rem;
		text-align: center;
	}

	.turn ~ .status {
		color: var(--text);
		font: 700 1.35rem / 1.5rem var(--display);
	}

	/* A browser that has asked before opens the microphone at once. */
	.opening ~ .status {
		animation: arrive 0.2s 0.6s backwards;
	}

	@keyframes arrive {
		from {
			opacity: 0;
		}
	}

	.teacher > :global(.bubble) {
		justify-self: center;
	}

	.teacher > :global(.tools) {
		text-align: center;
	}

	.teacher > :global(.tools > .panel) {
		text-align: start;
	}

	.said :global(.chips) {
		justify-content: center;
	}

	/* What is said, and not what there is to see. */
	.text :global(.markdown > p) {
		font: 500 clamp(1.4rem, 6vw, 2rem) / 1.3 var(--display);
		letter-spacing: -0.012em;
		text-align: center;
		text-wrap: balance;
	}

	.text {
		transition: opacity 0.2s;
	}

	.old {
		opacity: 0.45;
	}

	/* On a small phone the words need the room, and what was wrong has to be seen, too. */
	@media (max-height: 40rem) {
		.talking {
			gap: 1rem;
		}

		.teacher {
			gap: 0.6rem;
		}

		.face {
			width: 4.2rem;
			margin-block: 0.7rem 0.4rem;
		}
	}

	@media (max-height: 40rem) and (max-width: 40rem) {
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
</style>
