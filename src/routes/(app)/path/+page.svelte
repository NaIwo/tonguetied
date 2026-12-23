<script lang="ts">
	import { untrack } from 'svelte';
	import CanDos from '#lib/components/CanDos.svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Page from '#lib/components/Page.svelte';
	import { LEVEL_NAMES, LEVELS } from '#lib/levels.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const STATES = { current: 'Now', done: 'Done', claimed: 'Known', skipped: 'Skipped' };
</script>

<svelte:head>
	<title>Path – Tonguetied</title>
</svelte:head>

<Page title="Path" back={{ href: '/today', name: 'Today' }} narrow>
	{#if !data.isFollowed}
		<section class="panel off">
			<p>The path is off.</p>
			<Form action="?/follow">
				{#snippet children()}<button class="button">Follow it</button>{/snippet}
			</Form>
		</section>
	{/if}

	<nav aria-label="Levels">
		{#each LEVELS as level (level)}
			<a
				href="/path?level={level}"
				aria-label="{level} {LEVEL_NAMES[level]}"
				aria-current={level === data.level ? 'page' : undefined}
				data-sveltekit-replacestate
				data-sveltekit-noscroll>{level}</a
			>
		{/each}
	</nav>

	{#if data.next}
		<section class="panel off">
			<p>Nothing is left in {data.level}.</p>
			<Form action="?/next">
				{#snippet children()}<button class="button">Go on to {data.next}</button>{/snippet}
			</Form>
		</section>
	{/if}

	<ol class="rows">
		{#each data.units as { id, title, can, grammar, state }, index (id)}
			{const shown = $derived(can.filter(({ isShown }) => isShown).length)}
			<li>
				<!-- Only at first, so that what was tapped stays in view, with the way back. -->
				<details name="unit" open={untrack(() => state === 'current')}>
					<summary>
						<span class="number">{index + 1}</span>
						<h2>{title}</h2>
						<small class={state}>
							{#if state === 'done' || state === 'claimed'}<Icon name="check" />{/if}
							{state ? STATES[state] : shown ? `${shown} of ${can.length}` : ''}
						</small>
						<span class="arrow"><Icon name="next" /></span>
					</summary>
					<section aria-label={title}>
						<CanDos {can} />
						<p class="muted">{grammar}</p>
						<Form>
							{#snippet children()}
								<input type="hidden" name="unit" value={id} />
								<div class="buttons">
									{#if state !== 'current'}
										<button class="button" formaction="?/start">Start here</button>
									{/if}
									{#if state && state !== 'current'}
										<button class="button quiet" formaction="?/open" data-next>Open again</button>
									{:else}
										<button class="button quiet" formaction="?/know" data-next>I know this</button>
										<button class="button quiet" formaction="?/skip">Skip</button>
									{/if}
								</div>
							{/snippet}
						</Form>
					</section>
				</details>
			</li>
		{/each}
	</ol>
</Page>

<style>
	.off {
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		font-weight: 600;
	}

	nav {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		padding: 0.2rem;
		border-radius: 1.6rem;
		background: var(--raised);
	}

	nav a {
		display: grid;
		place-items: center;
		min-height: 2.75rem;
		border-radius: 1.4rem;
		color: var(--muted);
		font-weight: 600;
		text-decoration: none;
	}

	nav a:hover {
		color: var(--text);
	}

	nav a[aria-current] {
		background: var(--text);
		color: var(--ground);
	}

	summary {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 3.5rem;
		padding: 0.7rem clamp(1.1rem, 4vw, 1.5rem);
	}

	/* On a phone the last one would stay lit after it has been tapped. */
	@media (hover: hover) {
		summary:hover {
			background: var(--raised);
		}
	}

	summary:focus-visible {
		outline-offset: -3px;
	}

	.number {
		flex: none;
		width: 1.3rem;
		color: var(--muted);
	}

	h2 {
		flex: 1;
		font: 600 1.0625rem / 1.35 var(--body);
		letter-spacing: 0;
	}

	small {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		white-space: nowrap;
	}

	.arrow {
		display: grid;
		margin-inline-end: -0.35rem;
		color: var(--line);
		rotate: 90deg;
	}

	[open] .arrow {
		rotate: -90deg;
	}

	.current {
		color: var(--text);
		font-weight: 650;
	}

	details > section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
		padding: 0.2rem clamp(1.1rem, 4vw, 1.5rem) 1.4rem;
	}

	details > section > p {
		font-size: 1rem;
	}

	.buttons {
		gap: 0.6rem;
	}

	@media (max-width: 39.99rem) {
		.buttons {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		/* The first of three. */
		.button:nth-last-child(3) {
			grid-column: 1 / -1;
		}
	}
</style>
