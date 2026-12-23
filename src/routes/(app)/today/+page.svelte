<script lang="ts">
	import Bubble from '#lib/components/Bubble.svelte';
	import Composer from '#lib/components/Composer.svelte';
	import Face from '#lib/components/Face.svelte';
	import Failure from '#lib/components/Failure.svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Ideas from '#lib/components/Ideas.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import Page from '#lib/components/Page.svelte';
	import { withoutMarks } from '#lib/reading.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Today – Tonguetied</title>
</svelte:head>

<JobWatcher job={data.job} url="/today/events" />

<Page title="{data.learning.name} {data.level}">
	<div class="today">
		<section class="teacher" aria-label="Teacher">
			<div class="face"><Face character={data.character} talking={Boolean(data.job)} /></div>
			{#if data.isConnected}
				<div class="greeting">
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
				<Composer action="?/start" busy={false} language={data.learning} failed={form} />
				{#if data.opening}
					<Form action="?/start">
						{#snippet children()}
							<Ideas ideas={data.opening?.ideas ?? []} name="text" lang={data.explainedIn} />
						{/snippet}
					</Form>
				{/if}
			{:else}
				<p class="greeting">The cat has my tongue. Connect Claude and I can talk.</p>
				<a class="button" href="/settings/claude">Connect Claude</a>
			{/if}
		</section>

		<ul class="next">
			<li>
				{#if data.toReview}
					<a class="card review" href="/words/review">
						<strong>{data.toReview}</strong>
						<span>{data.toReview === 1 ? 'card' : 'cards'} to review</span>
						<Icon name="next" />
					</a>
				{:else if data.words}
					<a class="card" href="/words">
						<Icon name="check" />
						<span>Nothing to review</span>
					</a>
				{:else}
					<a class="card" href="/words/new"><Icon name="words" /><span>Pick your first words</span></a>
				{/if}
			</li>
			<li>
				{#if data.text}
					{const { id, title, opening, position, pages } = $derived(data.text)}
					<!-- Opening a text has its words explained, so not on the way of the mouse. -->
					<a class="card reading" href="/reading/{id}" data-sveltekit-preload-data="false">
						<span class="title" lang={data.learning.code} dir="auto">{title}</span>
						<span class="opening" lang={data.learning.code} dir="auto">{withoutMarks(opening)}</span>
						{#if pages > 1}<small>Page {position} of {pages}</small>{/if}
						<Icon name="reading" />
					</a>
				{:else}
					<a class="card reading" href="/reading/new">
						<Icon name="reading" /><span>Read something</span>
					</a>
				{/if}
			</li>
			{#if data.lesson}
				<li>
					<a class="card" href="/lessons/{data.lesson.id}">
						<span class="visually-hidden">Last lesson:</span>
						<span class="title" lang={data.explainedIn} dir="auto">{data.lesson.title}</span>
						<Icon name="lessons" />
					</a>
				</li>
			{/if}
		</ul>
	</div>
</Page>

<style>
	.today {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-items: start;
		gap: 0.9rem;
	}

	/* The teacher speaks from a bubble as big as the page. */
	.teacher {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.1rem;
		padding: clamp(1.25rem, 5vw, 2.5rem);
		border-radius: 2.4rem 2.4rem 2.4rem 0.4rem;
		background: var(--surface);
	}

	.face {
		width: 4.5rem;
	}

	.greeting {
		font: 600 clamp(1.45rem, 6vw, 2.1rem) / 1.28 var(--display);
		letter-spacing: -0.01em;
		overflow-wrap: anywhere;
		text-wrap: pretty;
	}

	div.greeting {
		min-height: 5.5rem;
	}

	.teacher > .button {
		justify-self: start;
	}

	.next {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.9rem;
	}

	.card {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: end;
		gap: 0.3rem;
		height: 100%;
		min-height: 6.5rem;
		padding: 1.25rem 4rem 1.25rem 1.4rem;
		border-radius: var(--bubble-large);
		background: var(--surface);
		font: 650 1.2rem / 1.3 var(--display);
		text-decoration: none;
		overflow-wrap: anywhere;
	}

	.card :global(svg) {
		position: absolute;
		top: 1.15rem;
		right: 1.25rem;
		width: 1.7rem;
		height: 1.7rem;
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
		font-size: 4.25rem;
		font-weight: 800;
		line-height: 0.9;
		letter-spacing: -0.04em;
	}

	.opening {
		display: -webkit-box;
		overflow: hidden;
		color: var(--muted);
		font: 400 1rem / 1.45 var(--body);
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}

	.card small {
		font-family: var(--body);
	}

	@media (min-width: 40rem) and (max-width: 63.99rem) {
		.next {
			grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
		}
	}

	@media (min-width: 64rem) {
		.today {
			grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr);
			align-items: stretch;
			gap: 1.1rem;
		}

		.teacher {
			min-height: 30rem;
			align-content: center;
		}

		.next {
			grid-auto-rows: 1fr;
			gap: 1.1rem;
		}
	}
</style>
