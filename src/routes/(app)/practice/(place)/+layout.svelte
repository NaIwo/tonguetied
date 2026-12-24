<script lang="ts">
	import { page } from '$app/state';
	import { countExercises } from '#lib/begun.ts';
	import Choice from '#lib/components/Choice.svelte';
	import Form from '#lib/components/Form.svelte';
	import Kept from '#lib/components/Kept.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import News from '#lib/components/News.svelte';
	import Next from '#lib/components/Next.svelte';
	import Page from '#lib/components/Page.svelte';
	import { minutesFor } from '#lib/exercises/types.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const { topic, open, mistakes } = $derived(data);
	const ask = (what: string) => `/practice/new?about=${what}`;
</script>

<svelte:head>
	<title>Practice – Tonguetied</title>
</svelte:head>

<Page title="Practice" lead="Short exercises. You see at once what was right, and why.">
	{#snippet actions()}
		<Menu label="Settings for Practice" title="For everything in Practice">
			<a class="item" href="/settings/practice#length">Exercises at once <small>{data.length}</small></a>
			<a class="item" href="/settings/practice#mode">
				Answer by <small>{data.mode === 'type' ? 'Typing' : 'Tapping'}</small>
			</a>
			<a class="item" href="/settings/practice#kinds">
				Kinds of exercises <small>{data.kinds.length} of {data.allKinds}</small>
			</a>
			{#if data.isQuiet !== null}
				<Form action="/practice?/quiet">
					{#snippet children()}
						<button class="item" aria-pressed={data.isQuiet}>
							I can’t talk now <small aria-hidden="true">{data.isQuiet ? 'On' : 'Off'}</small>
						</button>
					{/snippet}
				</Form>
			{/if}
		</Menu>
	{/snippet}

	<News way="practice" />

	<Next
		kicker={topic ? `Your topic · step ${topic.step} of ${topic.of}` : undefined}
		title={topic?.title ?? 'A bit of everything'}
		text={topic?.goal ?? 'Your words, your mistakes and something new.'}
		minutes={minutesFor(open?.of ? open.of - (open.done ?? 0) : data.length)}
	>
		{#snippet note()}
			{#if topic && !topic.isTalkedAbout && !open}
				Better after <a href="/lessons">your talk about it</a>.
			{/if}
		{/snippet}
		{#if open}
			<a class="button wide" href={open.href}>Go on: {open.done} of {open.of} done</a>
		{:else if topic?.href}
			<a class="button wide" href={topic.href} data-sveltekit-preload-data="tap">
				Start {countExercises(data.length)}
			</a>
		{:else}
			<Form action="/practice?/start">
				{#snippet children(pending)}
					{#if topic}<input type="hidden" name="unit" value={topic.id} />{/if}
					<button class="button wide">
						{pending ? 'Starting…' : `Start ${countExercises(data.length)}`}
					</button>
				{/snippet}
			</Form>
		{/if}
		{#if page.form?.error && page.url.pathname === '/practice'}
			<p class="error" role="alert">{page.form.error}</p>
		{/if}
	</Next>

	<div class="parts">
		<section class="section what" aria-labelledby="what-title">
			<h2 id="what-title">What do you want to practise?</h2>
			<ul class="choices">
				<Choice
					icon="again"
					name="Your mistakes"
					detail={mistakes.lately
						? `${mistakes.lately} from this week`
						: mistakes.all
							? `${mistakes.all} from before`
							: 'None yet. They come from your talks and exercises.'}
					href={mistakes.all ? ask('mistakes') : undefined}
					first={mistakes.all > 0}
				/>
				<Choice
					icon="words"
					name="Your words"
					detail={data.words
						? `${data.words} that you are learning`
						: 'None yet. Save some from a talk, a text or an exercise.'}
					href={data.words ? ask('words') : undefined}
				/>
				<Choice
					icon="practice"
					name="A topic or a rule"
					detail="The past, prepositions, food"
					href={ask('topic')}
				/>
			</ul>
		</section>

		<section class="section kinds" aria-labelledby="kinds-title">
			<h2 id="kinds-title">Or just one kind of exercise</h2>
			<ul class="choices">
				{#each data.kinds as { kind, name, about, icon } (kind)}
					<Choice {icon} {name} detail={about} href="/practice/new?kind={kind}" />
				{/each}
			</ul>
		</section>

		<div class="earlier"><Kept {...data.earlier} icon="practice" /></div>
	</div>
</Page>

{@render children()}

<style>
	.parts {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 2rem;
	}

	/* Nothing begun yet. */
	.earlier:empty {
		display: none;
	}

	@media (min-width: 64rem) {
		.parts {
			grid-template: 'what kinds' auto 'earlier kinds' 1fr / minmax(0, 1fr) minmax(0, 1fr);
			gap: 2.25rem 1.5rem;
		}

		.what {
			grid-area: what;
		}

		.kinds {
			grid-area: kinds;
		}

		.earlier {
			grid-area: earlier;
		}
	}
</style>
