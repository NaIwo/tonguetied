<script lang="ts">
	import { untrack } from 'svelte';
	import Bubble from '#lib/components/Bubble.svelte';
	import CanDos from '#lib/components/CanDos.svelte';
	import Due from '#lib/components/Due.svelte';
	import Face from '#lib/components/Face.svelte';
	import Failure from '#lib/components/Failure.svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import Page from '#lib/components/Page.svelte';
	import UnitWay from '#lib/components/UnitWay.svelte';
	import { firstOf } from '#lib/today.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	/** Always in this order, so that a thumb finds them. */
	const WAYS = ['lesson', 'practice', 'listening', 'reading'] as const;

	const { unit, unfinished, toReview } = $derived(data);
	const first = $derived(firstOf(data));
	const main = $derived(unit?.main ?? 'lesson');
	const openLesson = $derived(unit?.openLesson ?? null);
	/** It is how the lesson begins, so it is only there when that comes next. */
	const isGreeting = $derived(main === 'lesson' && !openLesson);
	/** Then the room for it stays, or all below it would jump. */
	let hasWaited = $state(Boolean(untrack(() => data.job)));
	$effect(() => {
		if (data.job) hasWaited = true;
	});
	const others = $derived(WAYS.filter((way) => way !== main));
</script>

<svelte:head>
	<title>Today – Tonguetied</title>
</svelte:head>

<JobWatcher job={data.job} url="/today/events" />

<Page title="{data.learning.name} {data.level}" narrow>
	{#snippet actions()}
		<a class="round settings" href="/settings" aria-label="Settings"><Icon name="settings" /></a>
	{/snippet}

	{#if toReview}
		<Due count={toReview} />
	{/if}

	{#if unfinished.length || data.aloud}
		{const aloud = $derived(data.aloud)}
		<section aria-labelledby="open-title">
			<h2 id="open-title">Go on</h2>
			<ul class="rows">
				{#each unfinished as { href, icon, title, lang, detail }, index (href)}
					<li>
						<a {href}>
							<Icon name={icon} />
							<span class="what">
								<span {lang} dir="auto">{title}</span>
								{#if detail}<small>{detail}</small>{/if}
							</span>
							{#if first === 'unfinished' && !index}
								<span class="button">Go on</span>
							{:else}
								<span class="arrow"><Icon name="next" /></span>
							{/if}
						</a>
					</li>
				{/each}
				{#if aloud}
					<li>
						<Form action={aloud.action}>
							{#snippet children()}
								{#each Object.entries(aloud.fields) as [name, value] (name)}
									<input type="hidden" {name} {value} />
								{/each}
								<button>
									<Icon name="microphone" />
									<span class="what">
										Say it <small>{aloud.words} {aloud.words === 1 ? 'word' : 'words'}</small>
									</span>
									<span class="arrow"><Icon name="next" /></span>
								</button>
							{/snippet}
						</Form>
					</li>
				{/if}
			</ul>
		</section>
	{/if}

	{#if data.nextLevel}
		<section class="panel" aria-labelledby="level-title">
			<h2 id="level-title">Nothing is left in {data.level}</h2>
			<div class="buttons">
				<Form action="/path?/next">
					{#snippet children()}
						<button
							class={['button', { quiet: first !== 'level' }]}
							name="level"
							value={data.nextLevel}>Go on to {data.nextLevel}</button
						>
					{/snippet}
				</Form>
				<a class="button quiet" href="/path">Path</a>
			</div>
		</section>
	{/if}

	<section
		class="panel"
		aria-labelledby={unit ? 'unit-title' : undefined}
		aria-label={unit ? undefined : 'Something new'}
	>
		{#if unit}
			<a class="where" href="/path">
				<h2 id="unit-title">{unit.title}</h2>
				<small>Path{unit.level ? ` ${unit.level},` : ''} {unit.place} of {unit.of}</small>
				<Icon name="next" />
			</a>
			<CanDos can={unit.can} />
		{/if}

		{#if !data.isConnected}
			<div class="teacher">
				<Face character={data.character} />
				<p class="greeting">
					The cat has my tongue. {data.owner
						? `Ask ${data.owner} to connect Claude.`
						: 'Connect Claude and I can talk.'}
				</p>
			</div>
			{#if !data.owner}
				<a class={['button', 'wide', { quiet: first !== 'unit' }]} href="/settings/claude">
					Connect Claude
				</a>
			{/if}
		{:else}
			{#if isGreeting}
				<div class="teacher">
					<Face character={data.character} talking={Boolean(data.job)} />
					<div class={['greeting', { waiting: hasWaited }]}>
						{#if data.job}
							<Bubble author="teacher" typing />
						{:else if data.greeting}
							<div lang={data.explainedIn}>
								<Markdown text={data.greeting} boldLang={data.learning.code} />
							</div>
						{:else}
							<strong lang={data.learning.code}>{data.learning.greeting}</strong>
						{/if}
					</div>
				</div>
				<p class="visually-hidden" role="status">{data.job ? 'The teacher is writing' : ''}</p>
				{#if !data.greeting && data.failure && !data.job}
					<Failure reason={form?.error ?? data.failure}>
						<Form action="?/retry">
							{#snippet children()}<button class="chip">Try again</button>{/snippet}
						</Form>
					</Failure>
				{/if}
			{/if}
			<div class="ways">
				<UnitWay
					way={main}
					unit={unit?.id ?? null}
					{openLesson}
					main
					quiet={first !== 'unit'}
				/>
				<ul>
					{#each others as way (way)}
						<li><UnitWay {way} unit={unit?.id ?? null} {openLesson} /></li>
					{/each}
				</ul>
			</div>
		{/if}
	</section>

	<a class="link lessons" href="/lessons">Lessons</a>
</Page>

<style>
	section:not(.panel) {
		display: grid;
		gap: 0.6rem;
	}

	h2 {
		font-size: 1.3rem;
	}

	.what {
		flex: 1 1 6rem;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.what small {
		display: block;
	}

	.arrow {
		display: grid;
		margin-inline-end: -0.35rem;
		color: var(--line);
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

	.teacher {
		display: grid;
		grid-template-columns: 2.75rem minmax(0, 1fr);
		align-items: center;
		gap: 0.9rem;
		margin-top: 0.3rem;
	}

	.greeting {
		font: 600 1.15rem / 1.35 var(--display);
		letter-spacing: -0.01em;
		overflow-wrap: anywhere;
		text-wrap: pretty;
	}

	/* About as much room as what is being written will take, so that nothing below it moves. */
	.waiting {
		min-height: 5.4em;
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

	.lessons {
		justify-self: start;
	}

	@media (min-width: 64rem) {
		/* The menu has them. */
		.settings,
		.lessons {
			display: none;
		}
	}
</style>
