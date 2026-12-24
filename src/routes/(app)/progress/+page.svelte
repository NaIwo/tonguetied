<script lang="ts">
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Ideas from '#lib/components/Ideas.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Page from '#lib/components/Page.svelte';
	import SayIt from '#lib/components/SayIt.svelte';
	import { LEVEL_NAMES, LEVELS_OF_WORDS } from '#lib/words.ts';
	import type { PageProps } from './$types';
	import Curve from './Curve.svelte';
	import Days from './Days.svelte';

	let { data }: PageProps = $props();

	const hasDone = $derived(data.doings.some(({ total }) => total));
	const part = (some: number, of: number) => `${(some / of) * 100}%`;
</script>

<svelte:head>
	<title>Progress – Tonguetied</title>
</svelte:head>

<Page title="Progress">
	{#snippet actions()}
		<Menu><a class="item" href="/settings/start-over">Start over</a></Menu>
	{/snippet}

	<div class="columns">
		{#if hasDone}
			<section class="panel" aria-label="What you did">
				<Days starts={data.starts} step={data.step} doings={data.doings} hasMore={data.hasMore} isAll={data.isAll} />
			</section>
		{:else}
			<section class="panel">
				<h2>Nothing done yet</h2>
				<a class="button" href="/today">Today</a>
			</section>
		{/if}

		<div class="beside">
			<section class="panel" aria-labelledby="can-title">
				<h2 id="can-title">What you can do</h2>
				<ul class="levels">
					{#each data.canDos as { level, of, shown, begun, claimed } (level)}
						<li>
							<a href="/path?level={level}">
								<strong>{level}</strong>
								<span class="meter" aria-hidden="true">
									<i style:width={part(shown, of)}></i>
									<i class="begun" style:width={part(begun, of)}></i>
									<i class="claimed" style:width={part(claimed, of)}></i>
								</span>
								<small>
									<span>You can do <b>{shown}</b> of {of} things</span>
									{#if begun}<span class="key begun"><b>{begun}</b> shown once</span>{/if}
									{#if claimed}<span class="key claimed"><b>{claimed}</b> known</span>{/if}
								</small>
							</a>
						</li>
					{/each}
				</ul>
			</section>

			<section class="panel" aria-labelledby="words-title">
				<h2 id="words-title">Words</h2>
				{#if data.words.all}
					<Curve starts={data.starts} counts={data.words.over} />
					<ul class="words">
						{#each LEVELS_OF_WORDS.toReversed() as level (level)}
							{#if data.words.levels[level]}
								<li>
									<a href="/words?show={level}"><strong>{data.words.levels[level]}</strong> {LEVEL_NAMES[level]}</a>
								</li>
							{/if}
						{/each}
						{#if data.words.hard}
							<li>
								<a href="/words?show=hard"><strong>{data.words.hard}</strong> Hard to remember</a>
							</li>
						{/if}
					</ul>
					{#if data.toReview}
						<a class="button quiet" href="/words/review">Review {data.toReview} today</a>
					{/if}
				{:else}
					<a class="button quiet" href="/words/new">New words</a>
				{/if}
			</section>
		</div>

		{#if data.mistakes.length || data.weakSpots.length}
			<section class="panel" aria-labelledby="mistakes-title">
				<h2 id="mistakes-title">What goes wrong</h2>
				{#if data.mistakes.length}
					<ul class="mistakes">
						{#each data.mistakes as { wrong, right, why, times } (`${wrong}\n${right}`)}
							<li>
								<details>
									<summary>
										<span lang={data.learning}>
											<span class="visually-hidden" lang="en">Wrong:</span>
											<del>{wrong}</del>
											<span class="visually-hidden" lang="en">Right:</span>
											<strong>{right}</strong>
										</span>
										{#if times > 1}<small>{times} times</small>{/if}
										<Icon name="next" />
									</summary>
									<div class="why" lang={data.explainedIn} dir="auto">
										<Markdown text={why} boldLang={data.learning} />
									</div>
								</details>
							</li>
						{/each}
					</ul>
					<Form action="/practice?/start">
						{#snippet children(pending)}
							<button class="button quiet" name="of" value="mistakes">
								{pending ? 'Starting…' : 'Practice your mistakes'}
							</button>
						{/snippet}
					</Form>
				{/if}
				{#if data.weakSpots.length}
					<Form action="/practice?/start">
						{#snippet children()}<Ideas ideas={data.weakSpots} name="about" lang="en" />{/snippet}
					</Form>
				{/if}
			</section>
		{/if}

		{#if data.hardToSay.length}
			<section class="panel" aria-labelledby="say-title">
				<h2 id="say-title">Hard to say</h2>
				<ul class="say" lang={data.learning}>
					{#each data.hardToSay as word (word)}
						<li>{word}<SayIt text={word} language={data.learning} /></li>
					{/each}
				</ul>
				<Form action="/practice?/start">
					{#snippet children(pending)}
						<button class="button quiet" name="kind" value="aloud">{pending ? 'Starting…' : 'Say them'}</button>
					{/snippet}
				</Form>
			</section>
		{/if}
	</div>
</Page>

<style>
	.columns,
	.beside {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.1rem;
	}

	.panel > .button,
	.panel > :global(form > .button) {
		justify-self: start;
	}

	@media (min-width: 64rem) {
		.columns {
			grid-template: auto auto 1fr / minmax(0, 1.5fr) minmax(0, 1fr);
		}

		.beside {
			grid-area: 1 / 2 / span 3;
		}
	}

	.mistakes li {
		border-top: 1px solid var(--separator);
	}

	summary {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		min-height: 3rem;
		padding-block: 0.5rem;
		line-height: 1.4;
	}

	summary > :global(svg) {
		color: var(--line);
		rotate: 90deg;
	}

	[open] > summary > :global(svg) {
		rotate: -90deg;
	}

	summary > span {
		display: flex;
		flex: 1;
		flex-wrap: wrap;
		gap: 0 0.8rem;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	summary small {
		white-space: nowrap;
	}

	del {
		color: var(--muted);
	}

	.why {
		padding-bottom: 0.8rem;
		color: var(--muted);
	}

	.levels {
		display: grid;
		gap: 0.6rem;
	}

	.levels a {
		display: grid;
		grid-template-columns: 2rem minmax(0, 1fr);
		align-items: center;
		gap: 0.3rem 0.8rem;
		min-height: 2.75rem;
		text-decoration: none;
	}

	.levels strong {
		font: 700 1.2rem var(--display);
	}

	.levels small {
		display: flex;
		flex-wrap: wrap;
		grid-column: 2;
		gap: 0 1rem;
	}

	b {
		color: var(--text);
		font-weight: 650;
	}

	.meter {
		display: flex;
		gap: 2px;
		height: 0.6rem;
		border-radius: 1rem;
		background: var(--ahead);
		overflow: hidden;
	}

	.meter i {
		background: var(--text);
	}

	.meter .claimed,
	.claimed::before {
		background: var(--line);
	}

	.meter .begun,
	.begun::before {
		background: repeating-linear-gradient(-55deg, var(--text) 0 2px, transparent 2px 5px);
	}

	.key::before {
		display: inline-block;
		width: 0.6rem;
		height: 0.6rem;
		margin-inline-end: 0.4rem;
		border-radius: 0.2rem;
		content: '';
	}

	.words {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.5rem 1rem;
	}

	.words a {
		display: block;
		padding-block: 0.3rem;
		color: var(--muted);
		font-weight: 500;
		line-height: 1.3;
		text-decoration: none;
	}

	.words strong {
		display: block;
		color: var(--text);
		font: 800 2rem / 1.1 var(--display);
		letter-spacing: -0.03em;
	}

	:is(.words, .levels) a:hover {
		text-decoration: underline;
	}

	.say {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.1rem;
		font-weight: 600;
	}

	.say li {
		display: flex;
		align-items: center;
		min-height: 2.75rem;
	}
</style>
