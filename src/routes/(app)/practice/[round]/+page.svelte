<script lang="ts">
	import { tick } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import Exercise from '#lib/components/exercises/Exercise.svelte';
	import Outcome from '#lib/components/exercises/Outcome.svelte';
	import Failure from '#lib/components/Failure.svelte';
	import Form from '#lib/components/Form.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Page from '#lib/components/Page.svelte';
	import Phrases from '#lib/components/Phrases.svelte';
	import type { RoundSoFar } from '#lib/server/practice/writer.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	/** How many there will be, while they are still being written. */
	let expected = $state(0);
	let written = 0;
	function onprogress(progress: RoundSoFar | null) {
		expected = progress?.of ?? 0;
		if (!progress || progress.written <= written) return;
		written = progress.written;
		void invalidateAll();
	}

	/** Which one is on the page. It stays there once it is answered, until they go on. */
	let on = $state<{ round: string; number: number }>();
	const open = $derived(data.exercises.find(({ result }) => !result));
	const current = $derived.by(() => {
		const number = on?.round === data.id ? on.number : form?.answered;
		return data.exercises.find((one) => one.number === number) ?? open;
	});
	$effect(() => {
		if (current) on = { round: data.id, number: current.number };
	});
	const place = $derived(current ? data.exercises.indexOf(current) + 1 : 0);
	const total = $derived(Math.max(data.exercises.length, expected));
	const wrong = $derived(
		data.exercises.flatMap((one) =>
			one.result === 'wrong' && !one.exercise.again ? [one] : []
		)
	);
	const isLast = $derived(!open && !data.job);

	let main = $state<HTMLElement>();
	/** The next one is here already, so there is nothing to load. */
	async function goOn(event: MouseEvent) {
		if (event.metaKey || event.ctrlKey || event.shiftKey) return;
		event.preventDefault();
		on = { round: data.id, number: open?.number ?? 0 };
		await tick();
		scrollTo(0, 0);
		if (!main?.contains(document.activeElement))
			main?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
	}
</script>

<svelte:head>
	<title>{data.title} – Tonguetied</title>
</svelte:head>

<JobWatcher job={data.job} url="/practice/{data.id}/events" refresh={!current} {onprogress} />

<Page title={data.title} back={{ href: '/practice', name: 'Practice' }} centered>
	{#snippet actions()}
		{#if current}
			<p class="muted" aria-label="{place} of {total}">{place} / {total}</p>
		{/if}
	{/snippet}

	<div class="body" bind:this={main}>
		{#if current}
			<Exercise
				exercise={current}
				mode={data.mode}
				languages={data.languages}
				error={form?.answered === current.number ? form.error : undefined}
				next={{ href: '?', name: isLast ? 'Finish' : 'Next', onclick: goOn }}
			/>
		{:else if data.job}
			<p class="muted" role="status">Writing exercises…</p>
		{:else if !data.exercises.length}
			<Failure reason={form?.roundError ?? data.failure ?? 'The exercises were not finished.'}>
				<Form action="?/again">
					{#snippet children()}<button class="button">Try again</button>{/snippet}
				</Form>
			</Failure>
		{:else}
			<h2 tabindex="-1">{wrong.length ? 'To look at again' : 'All right'}</h2>
			{#if wrong.length}
				<ul class="wrong">
					{#each wrong as exercise (exercise.number)}
						<li><Outcome {exercise} languages={data.languages} /></li>
					{/each}
				</ul>
			{/if}
			{#if data.words.length}
				<section aria-labelledby="words-title">
					<h2 id="words-title">Words to save</h2>
					<Phrases phrases={data.words} lang={data.languages.learning} from={{}} />
					{#if form?.saveError}<p class="error" role="alert">{form.saveError}</p>{/if}
				</section>
			{/if}
			{#if form?.roundError}<p class="error" role="alert">{form.roundError}</p>{/if}
			<div class="buttons">
				<Form action="?/more">
					{#snippet children(pending)}
						<button class="button">{pending ? 'Starting…' : 'More'}</button>
					{/snippet}
				</Form>
				{#if wrong.length}
					<Form action="?/repeat">
						{#snippet children()}<button class="button quiet">These again</button>{/snippet}
					</Form>
				{/if}
			</div>
		{/if}
	</div>
</Page>

<style>
	.body,
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
	}

	section {
		gap: 0.8rem;
	}

	.wrong {
		border-radius: var(--bubble-large);
		background: var(--surface);
	}

	.wrong li {
		padding: 1.1rem clamp(1.1rem, 4vw, 1.75rem);
	}

	.wrong li + li {
		border-top: 1px solid var(--separator);
	}
</style>
