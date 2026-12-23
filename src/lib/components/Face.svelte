<script lang="ts">
	// The teacher: the speech bubble from the logo, with the face of the chosen character.
	import type { TeacherStyle } from '#lib/teacher-styles.ts';

	type Props = { character: TeacherStyle; talking?: boolean; listening?: boolean; thinking?: boolean };
	let { character, talking = false, listening = false, thinking = false }: Props = $props();
</script>

<svg viewBox="2 1 30 29.5" aria-hidden="true" class={{ talking, listening, thinking }}>
	<path
		class="skin"
		d="M11 2h10a10 10 0 0 1 0 20h-8l-8.3 7.4A1 1 0 0 1 3 28.7V12a10 10 0 0 1 8-10Z"
	/>
	{#if character === 'warm'}
		<g class="eyes">
			<ellipse cx="13" cy="9.4" rx="1.35" ry="1.75" />
			<ellipse cx="21" cy="9.4" rx="1.35" ry="1.75" />
		</g>
		<g class="mouth">
			<path d="M12 13.2h10a5 5 0 0 1-10 0Z" />
			<path class="tongue" d="M14.1 17.2a3.4 3.4 0 0 1 5.8 0 5 5 0 0 1-5.8 0Z" />
		</g>
	{:else if character === 'cheeky'}
		<path class="line" d="M11.2 9.6q1.7-1.8 3.4 0" />
		<ellipse class="eyes" cx="21" cy="9.2" rx="1.35" ry="1.75" />
		<path class="line" d="M19.2 5.6q1.7-1 3.4-.2" />
		<g class="mouth">
			<path class="tongue" d="M16.4 14.8v2.6a2.3 2.3 0 0 0 4.6 0v-3.2Z" />
			<path class="line" d="M12 13.6q5 2.6 10.4-.4" />
		</g>
	{:else}
		<g class="eyes">
			<ellipse cx="13" cy="10" rx="1.35" ry="1.5" />
			<ellipse cx="21" cy="10" rx="1.35" ry="1.5" />
		</g>
		<path class="line" d="M11 6.9h3.8M19.2 6.9H23" />
		<path class="line mouth" d="M13.6 15.4h6.8" />
	{/if}
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		height: auto;
		fill: var(--on-accent);
	}

	.skin {
		fill: var(--accent);
	}

	.tongue {
		fill: #b3283a;
	}

	.line {
		fill: none;
		stroke: var(--on-accent);
		stroke-width: 1.7;
		stroke-linecap: round;
	}

	.eyes,
	.mouth {
		transform-box: fill-box;
		transform-origin: center;
	}

	.eyes {
		animation: blink 5s infinite;
	}

	.talking .mouth {
		transform-origin: top;
		animation: talk 0.5s ease-in-out infinite alternate;
	}

	svg {
		transform-origin: 30% 90%;
		transition: rotate 0.35s ease-out;
	}

	/* Leans over to them. */
	.listening {
		rotate: 7deg;
	}

	.listening .eyes {
		animation: none;
		scale: 1.18;
	}

	.thinking .eyes {
		animation: think 2.4s ease-in-out infinite alternate;
	}

	@keyframes think {
		0%,
		20% {
			transform: translate(-1.3px, -1.1px);
		}
		80%,
		100% {
			transform: translate(1.3px, -1.1px);
		}
	}

	@keyframes blink {
		0%,
		96%,
		100% {
			transform: none;
		}
		98% {
			transform: scaleY(0.1);
		}
	}

	@keyframes talk {
		to {
			transform: scaleY(0.55);
		}
	}
</style>
