<script lang="ts">
	import { tick } from 'svelte';
	import { countExercises } from '#lib/begun.ts';
	import Exercise from '#lib/components/exercises/Exercise.svelte';
	import Outcome from '#lib/components/exercises/Outcome.svelte';
	import Failure from '#lib/components/Failure.svelte';
	import Form from '#lib/components/Form.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Meanwhile from '#lib/components/Meanwhile.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Onward from '#lib/components/Onward.svelte';
	import Page from '#lib/components/Page.svelte';
	import Phrases from '#lib/components/Phrases.svelte';
	import Wait from '#lib/components/Wait.svelte';
	import { refresh } from '#lib/refresh.ts';
	import type { RoundSoFar } from '#lib/server/practice/writer.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	/** What there will be, while it is still being written. */
	let progress = $state<RoundSoFar & { round: string }>();
	const coming = $derived(data.job && progress?.round === data.id ? progress : null);
	function onprogress(latest: RoundSoFar | null) {
		if (!latest) return;
		const isMore = progress?.round !== data.id || latest.written > progress.written;
		progress = { ...latest, round: data.id };
		if (isMore) void refresh();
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
	const wrong = $derived(data.exercises.filter((one) => one.result === 'wrong' && !one.isAgain));
	/** What went wrong comes back at the end and does not count. */
	const own = $derived(data.exercises.filter(({ isAgain }) => !isAgain));
	const total = $derived(Math.max(own.length, coming?.of ?? 0));
	const place = $derived(
		!current ? '' : current.isAgain ? 'Again' : `${own.indexOf(current) + 1} of ${total}`
	);
	const isLast = $derived(!open && !data.job);
	let meanwhile = $state<Meanwhile>();

	/** The next one is here already, so there is nothing to load. */
	async function goOn(event: MouseEvent) {
		if (event.metaKey || event.ctrlKey || event.shiftKey) return;
		event.preventDefault();
		on = { round: data.id, number: open?.number ?? 0 };
		meanwhile?.clear();
		await tick();
		scrollTo(0, 0);
		if (!open) document.querySelector<HTMLElement>('main h2')?.focus({ preventScroll: true });
	}
</script>

<svelte:head>
	<title>{data.title} – Tonguetied</title>
</svelte:head>

<JobWatcher job={data.job} url="/practice/{data.id}/events" refresh={!current} {onprogress} />

<Page
	title={data.title}
	back={{ href: '/practice', name: 'Practice' }}
	centered
	filled={Boolean(current)}
	small={Boolean(current)}
>
	{#snippet actions()}
		<p class="muted">{place}</p>
		<Menu label="This round">
			<details>
				<summary class="item">Delete</summary>
				<Form action="?/delete">
					{#snippet children()}<button class="item danger">Delete for good</button>{/snippet}
				</Form>
			</details>
		</Menu>
	{/snippet}

	{#if data.making && !current}
		<Wait what={countExercises(data.length)} making={data.making} live={coming} back={{ href: '/practice', name: 'Practice' }} />
	{/if}
	{#key data.id}<Meanwhile waiting={Boolean(data.job) && !current} bind:this={meanwhile} />{/key}
	{#if current}
		<Exercise
			exercise={current}
			mode={data.mode}
			languages={data.languages}
			title={data.title}
			error={form?.answered === current.number ? form.error : undefined}
			next={{ href: '?', name: isLast ? 'Done' : 'Next', onclick: goOn }}
			lesson={data.lesson}
		/>
	{:else if !data.job}
		<div class="body">
			{#if data.failure}
				<h2 tabindex="-1">{own.length ? 'The rest could not be made' : 'The exercises could not be made'}</h2>
				<Failure reason={form?.error ?? data.failure}>
					<Form action="?/again">
						{#snippet children()}<button class="button">Try again</button>{/snippet}
					</Form>
					<Form action="?/delete">
						{#snippet children()}<button class="button quiet">Delete</button>{/snippet}
					</Form>
				</Failure>
			{:else}
				<h2 class="result" tabindex="-1">
					{wrong.length ? `${own.length - wrong.length} of ${own.length} right` : 'All correct'}
				</h2>
				{#if wrong.length}
					<section aria-labelledby="wrong-title">
						<h2 id="wrong-title">What went wrong</h2>
						<ul class="wrong">
							{#each wrong as exercise (exercise.number)}
								{const rule = $derived(data.stuck[exercise.number])}
								<li>
									<Outcome {exercise} languages={data.languages} />
									{#if rule}
										<Form action="/lessons?/start">
											{#snippet children(pending)}
												<input type="hidden" name="about" value={rule} />
												<button class="link">
													{pending ? 'Starting…' : 'Talk about this with your teacher'}
												</button>
											{/snippet}
										</Form>
									{/if}
								</li>
							{/each}
						</ul>
					</section>
				{/if}
				<div class="buttons">
					{#if wrong.length}
						<Form action="?/repeat">
							{#snippet children()}<button class="button quiet">Do these again</button>{/snippet}
						</Form>
					{/if}
					<Form action="?/more">
						{#snippet children(pending)}
							<button class="button quiet">
								{pending ? 'Starting…' : data.more ? `${data.more} new ones` : 'New ones'}
							</button>
						{/snippet}
					</Form>
				</div>
				{#if form?.roundError}<p class="error" role="alert">{form.roundError}</p>{/if}
				{#if data.words.length}
					<section aria-labelledby="words-title">
						<h2 id="words-title">Words to save</h2>
						<Phrases phrases={data.words} lang={data.languages.learning} from={{}} />
						{#if form?.saveError}<p class="error" role="alert">{form.saveError}</p>{/if}
					</section>
				{/if}
				<div class="foot">
					<Onward next={data.next} />
				</div>
			{/if}
		</div>
	{/if}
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

	.result {
		font-size: 2rem;
	}

	/* Where the button was during the round, however much went wrong. */
	.foot {
		position: sticky;
		z-index: 1;
		bottom: 0;
		display: grid;
		gap: 0.6rem;
		padding-block: 0.75rem calc(0.75rem + env(safe-area-inset-bottom));
		background: var(--ground);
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

	.wrong .link {
		text-align: start;
	}

	@media (max-width: 63.99rem) {
		.foot :global(:is(.buttons, form, .button)) {
			width: 100%;
		}
	}
</style>
