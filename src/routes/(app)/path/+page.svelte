<script lang="ts">
	import { untrack } from 'svelte';
	import CanDos from '#lib/components/CanDos.svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Page from '#lib/components/Page.svelte';
	import UnitWay from '#lib/components/UnitWay.svelte';
	import { LEVEL_NAMES, LEVELS } from '#lib/levels.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const STATES = { current: 'Now', done: 'Done', claimed: 'Known', skipped: 'Skipped' };
	/** The level on the page stays the same after a form, without JavaScript too. */
	const here = $derived(`?level=${data.level}`);
</script>

<svelte:head>
	<title>Path – Tonguetied</title>
</svelte:head>

<Page title="Path" back={{ href: '/today', name: 'Today' }} narrow>
	{#snippet actions()}
		{#if data.isFollowed}
			<Menu>
				<Form action="{here}&/follow">
					{#snippet children()}
						<button class="item" name="follow" value="off">Turn the path off</button>
					{/snippet}
				</Form>
			</Menu>
		{/if}
	{/snippet}

	{#if !data.isFollowed}
		<section class="panel off">
			<p>The path is off.</p>
			<Form action="{here}&/follow">
				{#snippet children()}
					<button class="button" name="follow" value="on" data-next>Follow it</button>
				{/snippet}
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
				data-sveltekit-reset="false">{level}</a
			>
		{/each}
	</nav>

	{#if data.nextLevel}
		<section class="panel off">
			<p>Nothing is left in {data.level}.</p>
			<Form action="?/next">
				{#snippet children()}
					<button class="button" name="level" value={data.nextLevel}>Go on to {data.nextLevel}</button>
				{/snippet}
			</Form>
		</section>
	{/if}

	<ol class="rows">
		{#each data.units as { id, title, can, state }, index (id)}
			<li>
				<!-- Only at first, so that what was tapped stays in view, with the way back. -->
				<details name="unit" open={untrack(() => state === 'current')}>
					<summary>
						<span class="number">{index + 1}</span>
						<h2>{title}</h2>
						<small class={state}>
							{#if state === 'done' || state === 'claimed'}<Icon name="check" />{/if}
							{state ? STATES[state] : ''}
						</small>
						<span class="arrow"><Icon name="next" /></span>
					</summary>
					<section aria-label={title}>
						<CanDos {can} />
						{#if state === 'current' && data.next}
							<UnitWay way={data.next.main} unit={id} openLesson={data.next.openLesson} main />
						{/if}
						<Form>
							{#snippet children()}
								<input type="hidden" name="unit" value={id} />
								<div class="buttons">
									{#if state !== 'current'}
										<button class="button" formaction="?/start" data-next={state || undefined}>
											Start here
										</button>
									{/if}
									{#if !state || state === 'current'}
										<button class="button quiet" formaction="{here}&/know">I know this</button>
										<button class="button quiet" formaction="{here}&/skip">Skip</button>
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


	.buttons {
		gap: 0.6rem;
	}

	@media (min-width: 40rem) {
		details > section > :global(:is(.button, form:not(:has(.buttons)))) {
			justify-self: start;
		}
	}

	@media (max-width: 39.99rem) {
		.buttons {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.button {
			padding-inline: 0.6rem;
		}

		/* The first of three. */
		.button:nth-last-child(3) {
			grid-column: 1 / -1;
		}
	}
</style>
