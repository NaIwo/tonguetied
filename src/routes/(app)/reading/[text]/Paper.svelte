<script lang="ts">
	// One page of a text as a sheet of paper, with those that are still to come under it. The teacher
	// looks over the edge, and comes up to read it aloud.
	import type { Snippet } from 'svelte';
	import Face from '#lib/components/Face.svelte';
	import type { TeacherStyle } from '#lib/teacher-styles.ts';

	type Props = {
		title: string;
		titleLang: string | undefined;
		character: TeacherStyle;
		isReading?: boolean;
		number?: number;
		pages?: number;
		/** It is still being written, so nobody knows where it ends. */
		isOpen?: boolean;
		/** What the teacher says about it. */
		hint?: Snippet | undefined;
		children: Snippet;
	};
	let { title, titleLang, character, isReading = false, number = 1, pages = 1, isOpen = false, hint, children }: Props = $props();

	const isLast = $derived(!isOpen && number === pages);
</script>

<div class={{ desk: true, reading: isReading }}>
	<div class="above">
		{@render hint?.()}
		<div class="face"><Face {character} talking={isReading} /></div>
	</div>
	<article class={['paper', { more: number < pages, many: number + 1 < pages }]}>
		<h1 class={{ again: number > 1 }} tabindex="-1" lang={titleLang} dir="auto">{title}</h1>
		{@render children()}
		{#if !isOpen}
			<footer>
				{#if isLast}
					<svg viewBox="2 1 30 29.5" role="img" aria-label="The end"
						><path d="M11 2h10a10 10 0 0 1 0 20h-8l-8.3 7.4A1 1 0 0 1 3 28.7V12a10 10 0 0 1 8-10Z" /></svg
					>
				{/if}
				{#if pages > 1}<p>{number} <span>of {pages}</span></p>{/if}
			</footer>
		{/if}
	</article>
</div>

<style>
	/* On a phone the letters need the room, and the edges of the paper are enough of a frame. */
	.desk {
		margin-inline: calc(0.5rem - var(--gutter));
	}

	.above {
		display: flex;
		align-items: end;
		justify-content: space-between;
		gap: 1rem;
		padding-inline: calc(var(--gutter) - 0.5rem) 1.75rem;
	}

	.face {
		flex: none;
		width: 2.75rem;
		margin: 0 0 -1.4rem auto;
		transition: translate 0.35s cubic-bezier(0.3, 1.5, 0.6, 1);
	}

	.reading .face {
		translate: 0 -0.95rem;
	}

	.paper {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
		padding: clamp(1.6rem, 6vw, 3rem) clamp(1.15rem, 5.5vw, 3rem) 1.4rem;
		border-radius: var(--bubble-large);
	}

	/* One or two more sheets, as many as anybody would count. */
	.more {
		margin-bottom: 0.5rem;
		box-shadow: 0 0.5rem 0 -0.2rem #bfb3a9;
	}

	.many {
		margin-bottom: 1rem;
		box-shadow:
			0 0.5rem 0 -0.2rem #bfb3a9,
			0 1rem 0 -0.45rem #857a73;
	}

	h1 {
		max-width: 38rem;
		font-size: clamp(1.9rem, 1.35rem + 2.4vw, 2.9rem);
		line-height: 1.08;
		letter-spacing: -0.025em;
	}

	/* From the second page on they know what they are reading. */
	.again {
		padding-bottom: 0.8rem;
		border-bottom: 1px solid var(--separator);
		color: var(--muted);
		font: 600 0.95rem / 1.4 var(--body);
		letter-spacing: 0;
	}

	footer {
		display: grid;
		justify-items: center;
		gap: 0.7rem;
		padding-top: 0.5rem;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
	}

	footer span {
		color: var(--muted);
		font-weight: 400;
	}

	svg {
		width: 1.35rem;
		fill: var(--accent);
	}

	@media (min-width: 40rem) {
		.desk {
			margin-inline: 0;
		}

		.above {
			padding-inline: 0 2.75rem;
		}

		.face {
			width: 3.1rem;
			margin-bottom: -1.6rem;
		}
	}
</style>
