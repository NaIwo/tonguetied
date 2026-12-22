<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = {
		author: 'teacher' | 'learner';
		lang?: string;
		dir?: 'rtl';
		/** Shows that the other side is writing. */
		typing?: boolean;
		/** For text that is announced in another way. */
		hidden?: boolean;
		children?: Snippet;
	};
	let { author, lang, dir, typing = false, hidden = false, children }: Props = $props();
</script>

<div class={['bubble', author, { typing }]} aria-hidden={hidden || typing || undefined}>
	<span class="visually-hidden">{author === 'teacher' ? 'Teacher:' : 'You:'}</span>
	{#if typing}
		<i></i><i></i><i></i>
	{:else}
		<div {lang} {dir}>{@render children?.()}</div>
	{/if}
</div>

<style>
	.bubble {
		justify-self: start;
		max-width: min(100%, 36rem);
		padding: 0.8rem 1.15rem 0.9rem;
		border-radius: 1.5rem 1.5rem 1.5rem 0.3rem;
		background: var(--surface);
		overflow-wrap: anywhere;
	}

	.learner {
		justify-self: end;
		border-radius: 1.5rem 1.5rem 0.3rem;
		background: var(--accent);
		color: var(--on-accent);
	}

	.learner div {
		white-space: pre-wrap;
	}

	.learner,
	.teacher {
		animation: arrive 0.18s ease-out;
	}

	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(0.4rem);
		}
	}

	.typing {
		display: flex;
		gap: 0.35rem;
		padding-block: 1.3rem;
	}

	i {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: var(--muted);
		animation: pulse 1.2s infinite;
	}

	i:nth-of-type(2) {
		animation-delay: 0.2s;
	}

	i:nth-of-type(3) {
		animation-delay: 0.4s;
	}

	@keyframes pulse {
		50% {
			opacity: 0.25;
		}
	}
</style>
