<script lang="ts">
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import Choice from '#lib/components/Choice.svelte';
	import Form from '#lib/components/Form.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Kept from '#lib/components/Kept.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import News from '#lib/components/News.svelte';
	import Page from '#lib/components/Page.svelte';
	import { EASES, KIND_NAMES, minutesOf, nameOfLength, type Idea } from '#lib/reading.ts';
	import type { LayoutProps } from './$types';
	import Cover from './Cover.svelte';
	import Paper from './Paper.svelte';

	let { data, children }: LayoutProps = $props();

	const { open, topic, first } = $derived(data);
	const minutes = $derived(minutesOf(data.usual.length, data.level, data.grown));
	const story = $derived(`${KIND_NAMES.story} · ${minutes} min`);
	/** What Claude has thought of is not always in the language of the interface. */
	const langOf = (idea: Idea) => (idea.isOurs ? undefined : data.explainedIn);
	const ask = (idea: Idea) => `/reading/new?idea=${encodeURIComponent(idea.title)}`;
	const sent = $derived(page.url.pathname === '/reading' ? page.form : null);
	/** The section they have asked others for, which are still thought of. A refresh forgets the form. */
	let asked = $state<string | null>(untrack(() => sent?.awaited ?? null));
	$effect(() => {
		if (sent?.awaited !== undefined) asked = sent.awaited;
	});
</script>

<svelte:head>
	<title>Read – Tonguetied</title>
</svelte:head>

{#each data.sections as { kind, job, isAwaited } (kind)}
	<JobWatcher job={isAwaited || asked === kind ? job : null} url="/reading/events?of={kind}" />
{/each}

<Page title="Read" lead="Short texts, written for you. Tap a word to see what it means.">
	{#snippet actions()}
		<Menu label="Settings for Read" title="For everything in Read">
			<a class="item" href="/settings/reading#length">Length <small>{nameOfLength(data.usual.length, data.level, data.grown)}</small></a>
			<a class="item" href="/settings/reading#ease">
				Difficulty <small>{EASES.find(([ease]) => ease === data.usual.ease)?.[1]}</small>
			</a>
			<a class="item" href="/settings/you">What you like <small>{data.likes || 'Nothing yet'}</small></a>
			<Form action="/reading?/marks">
				{#snippet children()}
					<button class="item" aria-pressed={data.areMarked}>
						Mark words I am learning <small aria-hidden="true">{data.areMarked ? 'On' : 'Off'}</small>
					</button>
				{/snippet}
			</Form>
		</Menu>
	{/snippet}

	<News way="reading" />

	<div class="top">
		{#if open}
			<Paper
				kicker={open.state.is === 'ready' ? 'Ready for you' : 'Go on reading'}
				title={open.title}
				lang={open.lang}
				detail={open.about?.join(' · ') ?? ''}
				drawing={open.drawing ?? 'book'}
				under={open.state.is === 'begun' ? (open.state.of ?? 1) - (open.state.done ?? 1) : 0}
			>
				<a class="button" href={open.href} data-sveltekit-preload-data="tap">
					{open.state.is === 'ready' ? 'Read it' : 'Read on'}
				</a>
			</Paper>
		{:else if topic}
			<Paper
				kicker="Your topic · step {topic.step} of {topic.of}"
				title={topic.title}
				text={topic.goal}
				detail={story}
				drawing="book"
			>
				{#if topic.href}
					<a class="button" href={topic.href} data-sveltekit-preload-data="tap">Read it</a>
				{:else}
					{@render write({ unit: topic.id })}
				{/if}
			</Paper>
		{:else if first}
			<Paper kicker="Begin with this one" title={first.title} lang={langOf(first)} detail={story} drawing={first.drawing}>
				{@render write({ idea: first.title, kind: 'story', drawing: first.drawing })}
			</Paper>
		{/if}

		<ul class="choices">
			{#if open && topic && open.unit !== topic.id}
				<Choice
					icon="path"
					name="Your topic: {topic.title}"
					detail="Step {topic.step} of {topic.of}: a story"
					href={topic.href ?? `/reading/new?unit=${topic.id}`}
				/>
			{/if}
			<Choice
				icon="link"
				name="Bring your own text"
				detail="Paste it or a link, add a PDF or a photo"
				href="/reading/own"
			/>
			<Choice icon="practice" name="Name a topic" detail="And get a text about it" href="/reading/new" />
		</ul>
	</div>

	{#each data.sections as { kind, title, about, other, covers, job, isAwaited, hasFailed } (kind)}
		{const isWaiting = $derived(Boolean(job) && (isAwaited || asked === kind))}
		<section class="section" aria-labelledby="{kind}-title">
			<div class="head">
				<h2 id="{kind}-title">{title}</h2>
				<Form action="/reading?/other">
					{#snippet children(pending)}
						<input type="hidden" name="kind" value={kind} />
						{#if isWaiting}
							<p class="muted waiting" role="status">Thinking of others…</p>
						{:else}
							<button class="link">{pending ? 'One moment…' : other}</button>
						{/if}
					{/snippet}
				</Form>
				<p class="muted">{about}</p>
				{#if sent?.of === kind}<p class="error" role="alert">{sent.error}</p>
				{:else if hasFailed && !job && asked === kind}<p class="error" role="alert">I cannot think of others now.</p>{/if}
			</div>
			<ul class="covers">
				{#each covers as idea (idea.title)}
					<Cover title={idea.title} lang={langOf(idea)} drawing={idea.drawing} {minutes} href={ask(idea)} />
				{/each}
			</ul>
		</section>
	{/each}

	<Kept {...data.shelf} icon="reading" title="Your shelf" />
</Page>

{@render children()}

{#snippet write(fields: Record<string, string>)}
	<Form action="/reading?/start">
		{#snippet children(pending)}
			{#each Object.entries(fields) as [name, value] (name)}<input type="hidden" {name} {value} />{/each}
			<button class="button">{pending ? 'Starting…' : 'Read it'}</button>
		{/snippet}
	</Form>
	{#if sent?.error && !sent.of}<p class="error" role="alert">{sent.error}</p>{/if}
{/snippet}

<style>
	.top {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
	}

	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0 1rem;
	}

	.head > p {
		flex: 1 0 100%;
	}

	h2 {
		font-size: 1.45rem;
	}

	.waiting {
		display: flex;
		align-items: center;
		min-height: 2.75rem;
	}

	.covers {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
	}

	@media (min-width: 64rem) {
		.top {
			grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
			gap: 1.5rem;
		}

		.top .choices {
			align-content: start;
		}

		.covers {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
</style>
