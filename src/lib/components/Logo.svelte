<script lang="ts">
	/** Inside the app: quieter, so that the teacher stands out, and only the sign on a small screen. */
	let { compact = false }: { compact?: boolean } = $props();
</script>

<a class={['logo', { compact }]} href="/">
	<svg viewBox="0 0 32 32" aria-hidden="true">
		<path
			fill="var(--accent)"
			d="M11 2h10a10 10 0 0 1 0 20h-8l-8.3 7.4A1 1 0 0 1 3 28.7V12a10 10 0 0 1 8-10Z"
		/>
		<!-- A line of speech with a knot in it. -->
		<path
			fill="none"
			stroke="var(--on-accent)"
			stroke-width="2.4"
			stroke-linecap="round"
			d="M8 14.5h6.5c5.5 0 6-7.5 1.5-7.5s-4 7.5 1.5 7.5H24"
		/>
	</svg>
	<span>tonguetied</span>
</a>

<style>
	.logo {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 2.75rem;
		font: 700 1.25rem / 1 var(--display);
		letter-spacing: -0.015em;
		color: var(--text);
		text-decoration: none;
	}

	svg {
		width: 1.9rem;
		height: 1.9rem;
	}

	.compact path:first-child {
		fill: var(--text);
	}

	@media (max-width: 30rem) {
		.compact span {
			position: absolute;
			clip-path: inset(50%);
		}
	}
</style>
