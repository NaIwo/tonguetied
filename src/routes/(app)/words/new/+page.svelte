<script lang="ts">
	import Failure from '#lib/components/Failure.svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Ideas from '#lib/components/Ideas.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Page from '#lib/components/Page.svelte';
	import Segments from '#lib/components/Segments.svelte';
	import type { WordsSoFar } from '#lib/server/words/writer.ts';
	import { BATCH_MAX, LINK_NAMES, LINKS } from '#lib/words.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let live = $state<WordsSoFar | null>(null);
	const COUNTS = ['10', '20', '30'];
	const CHOICES = [
		['learn', 'Learn'],
		['know', 'Know'],
		['skip', 'Skip']
	] as const;

	let count = $state('20');
	$effect.pre(() => {
		if (form?.count) count = form.count;
	});
</script>

<svelte:head>
	<title>New words – Tonguetied</title>
</svelte:head>

<JobWatcher
	job={data.job}
	url="/words/events?of=proposal"
	onprogress={(progress: WordsSoFar | null) => (live = progress)}
/>
<JobWatcher job={data.topicsJob} url="/words/events?of=topics" />

<Page
	title={data.proposal?.topic || live?.topic || 'New words'}
	back={{ href: '/words', name: 'Words' }}
>
	{#if data.job}
		<p class="muted" role="status">
			{live?.words.length ? `${live.words.length} of ${live.count}` : 'Choosing words…'}
		</p>
		<ul class="words" aria-hidden="true">
			{#each live?.words ?? [] as { term, meaning }, index (index)}
				<li class="fresh">
					<b lang={data.learning.code} dir="auto">{term}</b>
					<span lang={data.native} dir="auto">{meaning}</span>
				</li>
			{/each}
		</ul>
	{:else if data.proposal}
		{#if data.proposal.words.length}
			<Form action="?/accept">
				{#snippet children(pending)}
					{#if form?.outdated}
						<p class="error" role="alert">These are other words than before. Look at them first.</p>
					{/if}
					<input type="hidden" name="proposal" value={data.proposal?.id} />
					<ul class="words">
						{#each data.proposal?.words ?? [] as word, index (index)}
							<li>
								<div class="text">
									<b lang={data.learning.code} dir="auto">{word.term}</b>
									<span lang={data.native} dir="auto">{word.meaning}</span>
									{#if word.example}
										<p lang={data.learning.code} dir="auto">{word.example}</p>
									{/if}
									{#each LINKS as how (how)}
										{const terms = $derived(word.related.filter((other) => other.how === how))}
										{#if terms.length}
											<p class="related">
												{LINK_NAMES[how]}:
												<span lang={data.learning.code}>{terms.map(({ term }) => term).join(', ')}</span>
											</p>
										{/if}
									{/each}
								</div>
								<Segments
									name="word{index}"
									label={word.term}
									hideLabel
									options={CHOICES}
									value="learn"
								/>
							</li>
						{/each}
					</ul>
					<div class="buttons sticky">
						<button class="button">{pending ? 'Saving…' : 'Make flashcards'}</button>
						<button class="button quiet" formaction="?/discard">Discard all</button>
					</div>
				{/snippet}
			</Form>
		{:else}
			<p class="muted">You already have the words that belong here. Try a narrower topic.</p>
			<Form action="?/discard">
				{#snippet children()}<button class="button">Another topic</button>{/snippet}
			</Form>
		{/if}
	{:else}
		{#if data.failure}<Failure reason={data.failure} />{/if}
		<div class="ways">
			<section class="panel" aria-labelledby="topic-title">
				<h2 id="topic-title">By topic</h2>
				<Form action="?/propose">
					{#snippet children(pending)}
						{#if data.unit}<input type="hidden" name="unit" value={data.unit.id} />{/if}
						<Field
							name="topic"
							label="Topic"
							value={form?.topic ?? data.unit?.title ?? ''}
							error={form?.topicError}
							autocomplete="off"
							maxlength={200}
						/>
						<div class="count">
							<Segments
								name="count"
								label="How many"
								options={COUNTS.map((option) => [option, option] as const)}
								value={count}
								onpick={(option) => (count = option)}
							/>
							<input
								type="number"
								name="other"
								min="1"
								max={BATCH_MAX}
								inputmode="numeric"
								aria-label="Another number, up to {BATCH_MAX}"
								placeholder="Other"
								aria-invalid={form?.countError ? 'true' : undefined}
								aria-describedby={form?.countError ? 'count-error' : undefined}
								value={COUNTS.includes(count) ? '' : count}
								oninput={({ currentTarget }) => (count = currentTarget.value || '20')}
							/>
						</div>
						{#if form?.countError}<p class="error" id="count-error">{form.countError}</p>{/if}
						<button class="button go">{pending ? 'Starting…' : 'Find words'}</button>
						{#if data.topics?.length}
							<Ideas ideas={data.topics} name="idea" lang={data.explainedIn} />
						{:else if data.topicsJob}
							<p class="muted">Thinking of topics…</p>
						{/if}
					{/snippet}
				</Form>
			</section>

			<section class="panel" aria-labelledby="own-title">
				<h2 id="own-title">Your own</h2>
				<Form action="?/own">
					{#snippet children(pending)}
						<Field
							name="own"
							label="Your own words"
							hideLabel
							hint="One on each line. With the meaning, if you like: word = meaning"
							rows={6}
							value={form?.own}
							error={form?.ownError}
						/>
						<button class="button go">{pending ? 'Saving…' : 'Save'}</button>
					{/snippet}
				</Form>
			</section>
		</div>
	{/if}
</Page>

<style>
	.ways {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
		align-items: start;
		gap: 1rem;
	}

	.go {
		justify-self: start;
	}

	.count {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 0.6rem;
	}

	.count input {
		width: 6rem;
		border-radius: 1.6rem;
		text-align: center;
	}

	.words {
		border-radius: var(--bubble-large);
		background: var(--surface);
	}

	.words:empty {
		display: none;
	}

	.words li {
		display: flex;
		flex-wrap: wrap;
		align-items: start;
		justify-content: space-between;
		gap: 0.7rem 1.5rem;
		padding: 1.1rem clamp(1.1rem, 4vw, 1.75rem);
		overflow-wrap: anywhere;
	}

	.words li + li {
		border-top: 1px solid var(--separator);
	}

	.text {
		flex: 1 1 14rem;
		min-width: 0;
	}

	.words b {
		display: block;
		font: 650 1.25rem / 1.3 var(--display);
	}

	.words span[lang] {
		color: var(--muted);
	}

	.words p {
		margin-top: 0.35rem;
		font-size: 0.975rem;
		line-height: 1.45;
	}

	.words .related {
		color: var(--muted);
	}

	.related span[lang] {
		color: var(--text);
	}

	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(0.5rem);
		}
	}

	.fresh {
		animation: arrive 0.25s ease-out;
	}

	/* Always at hand, however long the list is. */
	.sticky {
		position: sticky;
		z-index: 1;
		bottom: var(--tabs);
		padding-block: 0.75rem;
		background: var(--ground);
	}
</style>
