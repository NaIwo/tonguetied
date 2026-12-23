<script lang="ts">
	import Bubble from '#lib/components/Bubble.svelte';
	import CanDos from '#lib/components/CanDos.svelte';
	import Composer from '#lib/components/Composer.svelte';
	import Face from '#lib/components/Face.svelte';
	import Failure from '#lib/components/Failure.svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Ideas from '#lib/components/Ideas.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import Page from '#lib/components/Page.svelte';
	import UnitWay from '#lib/components/UnitWay.svelte';
	import { withoutMarks } from '#lib/reading.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	/** Always in this order, so that a thumb finds them. */
	const WAYS = ['lesson', 'practice', 'listening', 'reading'] as const;

	const unit = $derived(data.unit);
	/** The first idea is the unit, which has a button of its own. */
	const ideas = $derived(data.opening?.ideas.slice(unit ? 1 : 0) ?? []);
</script>

<svelte:head>
	<title>Today – Tonguetied</title>
</svelte:head>

<JobWatcher job={data.job} url="/today/events" />

<Page title="{data.learning.name} {data.level}">
	{#snippet actions()}
		<a class="round settings" href="/settings" aria-label="Settings"><Icon name="settings" /></a>
	{/snippet}

	<div class="today">
		{#if unit}
			<section class="panel unit" aria-labelledby="unit-title">
				<a class="where" href="/path">
					<h2 id="unit-title">{unit.title}</h2>
					<small>Path{unit.level ? ` ${unit.level},` : ''} {unit.place} of {unit.of}</small>
					<Icon name="next" />
				</a>
				<CanDos can={unit.can} />
				{#if data.isConnected}
					<div class="ways">
						<UnitWay way={unit.main} unit={unit.id} openLesson={unit.openLesson} main />
						<ul>
							{#each WAYS.filter((way) => way !== unit.main) as way (way)}
								<li><UnitWay {way} unit={unit.id} openLesson={unit.openLesson} /></li>
							{/each}
						</ul>
					</div>
				{/if}
			</section>
		{:else if data.nextLevel}
			<section class="panel unit" aria-labelledby="unit-title">
				<h2 id="unit-title">Nothing is left in {data.level}</h2>
				<div class="buttons">
					<Form action="/path?/next">
						{#snippet children()}
							<button class="button" name="level" value={data.nextLevel}>Go on to {data.nextLevel}</button>
						{/snippet}
					</Form>
					<a class="button quiet" href="/path">Path</a>
				</div>
			</section>
		{/if}

		{#if data.toReview}
			<a class="card review" href="/words/review">
				<strong>{data.toReview}</strong>
				<span>{data.toReview === 1 ? 'card' : 'cards'} to review</span>
				<Icon name="next" />
			</a>
		{:else}
			<a class="card" href="/words/new{unit ? `?unit=${unit.id}` : ''}">
				<Icon name="words" />
				<span>{data.words ? 'New words' : 'Pick your first words'}</span>
			</a>
		{/if}

		<section class="teacher" aria-label="Teacher">
			<div class="face"><Face character={data.character} talking={Boolean(data.job)} /></div>
			{#if data.isConnected}
				<div class={['greeting', { waiting: data.job }]}>
					{#if data.job}
						<Bubble author="teacher" typing />
					{:else if data.opening}
						<div lang={data.explainedIn}>
							<Markdown text={data.opening.greeting} boldLang={data.learning.code} />
						</div>
					{/if}
				</div>
				<p class="visually-hidden" role="status">{data.job ? 'The teacher is writing' : ''}</p>
				{#if !data.opening && data.failure && !data.job}
					<Failure reason={data.failure}>
						<Form action="?/retry">
							{#snippet children()}<button class="chip">Try again</button>{/snippet}
						</Form>
					</Failure>
				{/if}
				<Composer action="?/start" busy={false} language={data.learning} failed={form} focused={!unit} />
				{#if ideas.length}
					<Form action="?/start">
						{#snippet children()}<Ideas {ideas} name="text" lang={data.explainedIn} />{/snippet}
					</Form>
				{:else if data.job}
					<div class="no-ideas"></div>
				{/if}
			{:else}
				<p class="greeting">
					The cat has my tongue. {data.owner
						? `Ask ${data.owner} to connect Claude.`
						: 'Connect Claude and I can talk.'}
				</p>
				{#if !data.owner}<a class="button" href="/settings/claude">Connect Claude</a>{/if}
			{/if}
		</section>

		{#if data.text || data.lesson || data.hasLessons}
			<ul class="rows" aria-label="Go on">
				{#if data.lesson}
					<li>
						<a href="/lessons/{data.lesson.id}">
							<Icon name="lessons" />
							<span class="what" lang={data.explainedIn} dir="auto">{data.lesson.title}</span>
							<small>Go on</small>
						</a>
					</li>
				{/if}
				{#if data.text}
					{const { id, title, opening, position, pages } = $derived(data.text)}
					<li>
						<!-- Opening a text has its words explained, so not on the way of the mouse. -->
						<a href="/reading/{id}" data-sveltekit-preload-data="false">
							<Icon name="reading" />
							<span class="what" lang={data.learning.code} dir="auto">
								{title}
								<small class="opening">{withoutMarks(opening)}</small>
							</span>
							{#if pages > 1}<small>{position} of {pages}</small>{/if}
						</a>
					</li>
				{/if}
				{#if data.hasLessons}
					<li class="all">
						<a href="/lessons"><span class="what">All lessons</span><Icon name="next" /></a>
					</li>
				{/if}
			</ul>
		{/if}
	</div>
</Page>

<style>
	.today {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-items: start;
		gap: 0.9rem;
	}

	.where {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		margin-block: -0.4rem;
		text-decoration: none;
	}

	.where h2 {
		flex: 1;
		font-size: 1.5rem;
	}

	.where small {
		white-space: nowrap;
	}

	.where :global(svg) {
		margin-inline-end: -0.35rem;
		color: var(--line);
	}

	.where:hover :global(svg) {
		color: var(--text);
	}

	.ways {
		display: grid;
		gap: 0.6rem;
	}

	.ways ul {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.5rem;
	}

	.ways :global(.button) {
		width: 100%;
	}

	.ways li :global(.button) {
		flex-direction: column;
		gap: 0.3rem;
		height: 100%;
		padding: 0.7rem 0.3rem;
		border-radius: var(--bubble);
		font-size: 1rem;
	}

	/* The teacher speaks from a bubble as big as the page. */
	.teacher {
		display: grid;
		grid-template-columns: 2.75rem minmax(0, 1fr);
		align-content: start;
		gap: 1rem 0.9rem;
		padding: clamp(1.1rem, 4vw, 1.75rem);
		border-radius: var(--bubble-large);
		background: var(--surface);
	}


	.teacher > :global(:not(.face, .greeting)) {
		grid-column: 1 / -1;
	}

	.greeting {
		align-self: center;
		font: 600 1.15rem / 1.35 var(--display);
		letter-spacing: -0.01em;
		overflow-wrap: anywhere;
		text-wrap: pretty;
	}

	/* About as much room as what is being written will take, so that nothing below it moves. */
	.waiting {
		min-height: 6.75em;
	}

	.no-ideas {
		min-height: 6.1rem;
	}

	.teacher > .button {
		justify-self: start;
	}

	.card {
		display: flex;
		align-items: center;
		gap: 0.9rem;
		min-height: 4rem;
		padding: 0.8rem 1.4rem;
		border-radius: var(--bubble-large);
		background: var(--surface);
		font: 650 1.2rem / 1.3 var(--display);
		text-decoration: none;
		overflow-wrap: anywhere;
	}

	.card:hover {
		background: var(--raised);
	}

	.review,
	.review:hover {
		background: var(--text);
		color: var(--ground);
	}

	.review strong {
		font-size: 2.6rem;
		font-weight: 800;
		line-height: 1;
		letter-spacing: -0.04em;
	}

	.review span {
		flex: 1;
	}

	.what {
		flex: 1;
		min-width: 0;
	}

	.opening {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	@media (min-width: 64rem) {
		/* The menu has them. */
		.settings,
		.all,
		.rows:not(:has(li:not(.all))) {
			display: none;
		}

		.today {
			grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr);
			gap: 1.1rem;
		}

		.waiting {
			min-height: 4.05em;
		}

		.no-ideas {
			min-height: 2.75rem;
		}

		.today > section {
			grid-column: 1;
			grid-row-end: span 2;
		}

		.card {
			grid-area: 1 / 2;
		}

		.rows {
			grid-area: 2 / 2 / span 3;
		}

		.ways {
			grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
		}

		.ways > :global(:is(a, form)) {
			height: 100%;
		}

		.ways > :global(form .button) {
			height: 100%;
		}

		.review {
			display: grid;
			grid-template-columns: minmax(0, 1fr) auto;
			gap: 0.2rem;
			padding-block: 1.25rem;
		}

		.review strong {
			font-size: 4.25rem;
			line-height: 0.9;
		}

		.review :global(svg) {
			grid-area: 1 / 2;
		}
	}
</style>
