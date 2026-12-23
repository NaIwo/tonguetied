<script lang="ts">
	import { untrack } from 'svelte';
	import Bubble from '#lib/components/Bubble.svelte';
	import CanDos from '#lib/components/CanDos.svelte';
	import Composer from '#lib/components/Composer.svelte';
	import Due from '#lib/components/Due.svelte';
	import Face from '#lib/components/Face.svelte';
	import Failure from '#lib/components/Failure.svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Ideas from '#lib/components/Ideas.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import Page from '#lib/components/Page.svelte';
	import UnitWay from '#lib/components/UnitWay.svelte';
	import { talk } from '#lib/talk.svelte.ts';
	import { firstOf } from '#lib/today.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	/** Always in this order, so that a thumb finds them. */
	const WAYS = ['practice', 'listening', 'reading'] as const;

	const { unit, unfinished, toReview, open } = $derived(data);
	const first = $derived(firstOf(data));
	/** What comes next in the unit. Answering the teacher is the lesson. */
	const next = $derived(unit?.main ?? 'lesson');
	const isWayFirst = $derived(first === 'unit' && next !== 'lesson');
	/** What they said here before there was a lesson, and what has not arrived, comes first. */
	const answered = $derived(talk.unsentIn(null) ? null : open?.id);
	const isWriting = $derived(Boolean(data.job) && !data.greeting && !open);
	/** Then the room for it stays, or all below it would jump. */
	let hasWaited = $state(Boolean(untrack(() => isWriting)));
	$effect(() => {
		if (isWriting) hasWaited = true;
	});
</script>

{#snippet ways()}
	<ul class="ways">
		{#each WAYS as way (way)}
			<li>
				<UnitWay {way} unit={unit?.id ?? null} quiet={first !== 'unit' || next !== way} />
			</li>
		{/each}
	</ul>
{/snippet}

{#snippet teacher()}
	<div class="teacher">
		<Face character={data.character} talking={isWriting} />
		<div class={['greeting', { waiting: hasWaited }]}>
			{#if open}
				<small lang={data.explainedIn}>{open.title}</small>
				{#if open.question}{@render said(open.question)}{/if}
			{:else if isWriting}
				<Bubble author="teacher" typing />
			{:else if data.greeting}
				{@render said(data.greeting)}
			{:else}
				<strong lang={data.learning.code}>{data.learning.greeting}</strong>
			{/if}
		</div>
	</div>
	<p class="visually-hidden" role="status">{isWriting ? 'The teacher is writing' : ''}</p>
	{#if !open && !data.greeting && data.failure && !data.job}
		<Failure reason={data.failure}>
			<Form action="?/retry">
				{#snippet children()}<button class="chip">Try again</button>{/snippet}
			</Form>
		</Failure>
	{/if}
	<Composer
		action={open ? `?lesson=${open.id}&/start` : '?/start'}
		lesson={answered}
		canBegin
		busy={false}
		language={data.learning}
		failed={form}
		quiet={first !== 'unit' || isWayFirst}
		focused={!unit && first === 'unit'}
	/>
{/snippet}

{#snippet said(text: string)}
	<div lang={data.explainedIn}>
		<Markdown {text} boldLang={data.learning.code} />
	</div>
{/snippet}

<svelte:head>
	<title>Today – Tonguetied</title>
</svelte:head>

<JobWatcher job={data.job} url="/today/events" />

<Page title="{data.learning.name} {data.level}" narrow>
	{#snippet actions()}
		<a class="round settings" href="/settings" aria-label="Settings"><Icon name="settings" /></a>
	{/snippet}

	{#if toReview}
		<Due count={toReview} quiet={first !== 'review'} />
	{/if}

	{#if data.aloud}
		{const { words, ...form } = $derived(data.aloud)}
		<Due count={words} what="to say again" name="Say it" {form} quiet={first !== 'aloud'} />
	{/if}

	{#if unfinished.length}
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
			<!-- What to press is in sight on the smallest phone. -->
			{#if isWayFirst}{@render ways()}{/if}
			{@render teacher()}
			{#if !isWayFirst}{@render ways()}{/if}
			{#if data.ideas.length}
				<Form action="/lessons?/start">
					{#snippet children()}<Ideas ideas={data.ideas} name="idea" lang={data.explainedIn} />{/snippet}
				</Form>
			{/if}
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

	.greeting small {
		display: block;
		font: 500 1rem / 1.4 var(--body);
	}

	/* About as much room as what is being written will take, so that nothing below it moves. */
	.waiting {
		display: grid;
		align-content: center;
		min-height: 5.4em;
	}

	.ways {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.5rem;
	}

	.ways :global(.button) {
		width: 100%;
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
