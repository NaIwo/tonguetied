<script lang="ts">
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import Page from '#lib/components/Page.svelte';
	import type { WordsSoFar } from '#lib/server/words/writer.ts';
	import { BATCH_MAX, LINK_NAMES } from '#lib/words.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let live = $state<WordsSoFar | null>(null);
	const COUNTS = [10, 20, 30];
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
									{#each word.related as { term, how }, position (position)}
										<p class="related">
											{LINK_NAMES[how]}: <span lang={data.learning.code}>{term}</span>
										</p>
									{/each}
								</div>
								<fieldset>
									<legend class="visually-hidden">{word.term}</legend>
									{#each CHOICES as [value, name] (value)}
										<label>
											<input type="radio" name="word{index}" {value} checked={value === 'learn'} />
											<span>{name}</span>
										</label>
									{/each}
								</fieldset>
							</li>
						{/each}
					</ul>
					<div class="buttons">
						<button class="button">{pending ? 'Saving…' : 'Make flashcards'}</button>
						<button class="link" formaction="?/discard">Discard all</button>
					</div>
				{/snippet}
			</Form>
		{:else}
			<p>You already have the words that belong here. Try a narrower topic.</p>
			<Form action="?/discard">
				{#snippet children()}<button class="button">Another topic</button>{/snippet}
			</Form>
		{/if}
	{:else}
		<Form action="?/propose">
			{#snippet children(pending)}
				{#if data.failure}<p class="error" role="alert">{data.failure}</p>{/if}
				<Field
					name="topic"
					label="Topic"
					value={form?.topic ?? ''}
					error={form?.topicError}
					autocomplete="off"
					maxlength={200}
				/>
				<fieldset class="count">
					<legend>How many</legend>
					{#each COUNTS as option (option)}
						<label>
							<input type="radio" name="count" value={String(option)} bind:group={count} />
							<span>{option}</span>
						</label>
					{/each}
					<label class="other">
						<span class="visually-hidden">Another number, up to {BATCH_MAX}</span>
						<input
							type="number"
							name="other"
							min="1"
							max={BATCH_MAX}
							inputmode="numeric"
							placeholder="Other"
							aria-invalid={form?.countError ? 'true' : undefined}
							aria-describedby={form?.countError ? 'count-error' : undefined}
							value={COUNTS.map(String).includes(count) ? '' : count}
							oninput={({ currentTarget }) => (count = currentTarget.value || '20')}
						/>
					</label>
				</fieldset>
				{#if form?.countError}<p class="error" id="count-error">{form.countError}</p>{/if}
				<button class="button go">{pending ? 'Starting…' : 'Find words'}</button>

				{#if data.topics?.length}
					<ul class="ideas" aria-label="Ideas" lang={data.explainedIn}>
						{#each data.topics as topic (topic)}
							<li><button name="idea" value={topic}>{topic}</button></li>
						{/each}
					</ul>
				{:else if data.topicsJob}
					<p class="muted">Thinking of topics…</p>
				{/if}
			{/snippet}
		</Form>

		<section aria-labelledby="own-title">
			<h2 id="own-title">Your own</h2>
			<Form action="?/own">
				{#snippet children(pending)}
					<Field
						name="own"
						label="Your own words"
						hideLabel
						hint="One on each line. With the meaning, if you like: word = meaning"
						rows={4}
						value={form?.own ?? ''}
						error={form?.ownError}
					/>
					<button class="button go">{pending ? 'Saving…' : 'Save'}</button>
				{/snippet}
			</Form>
		</section>
	{/if}
</Page>

<style>
	.muted,
	.error {
		margin: 0;
		color: var(--muted);
	}

	.error {
		color: var(--error);
		font-weight: 550;
		overflow-wrap: anywhere;
	}

	.go {
		justify-self: start;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.words li {
		display: flex;
		flex-wrap: wrap;
		align-items: start;
		justify-content: space-between;
		gap: 0.6rem 1.5rem;
		padding-block: 1rem;
		border-top: 1px solid var(--separator);
		overflow-wrap: anywhere;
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
		margin: 0.35rem 0 0;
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

	fieldset {
		display: flex;
		margin: 0;
		padding: 0;
		border: 0;
	}

	fieldset label {
		position: relative;
		cursor: pointer;
	}

	fieldset input[type='radio'] {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}

	fieldset label > span:not(.visually-hidden) {
		display: grid;
		place-items: center;
		min-width: 3.6rem;
		min-height: 2.75rem;
		padding-inline: 0.8rem;
		background: var(--surface);
		color: var(--muted);
		font-weight: 600;
	}

	fieldset label:first-of-type > span {
		border-radius: 1.2rem 0 0 0.3rem;
	}

	li fieldset label:last-of-type > span {
		border-radius: 0 1.2rem 1.2rem 0;
	}

	fieldset label:hover > span {
		color: var(--text);
	}

	fieldset input:checked + span {
		background: var(--text) !important;
		color: var(--ground) !important;
	}

	fieldset input:focus-visible + span {
		outline: 3px solid var(--text);
		outline-offset: 2px;
	}

	.count {
		flex-wrap: wrap;
		align-items: stretch;
	}

	legend {
		margin-bottom: 0.4rem;
		font-weight: 650;
	}

	.other input {
		width: 5.5rem;
		height: 100%;
		min-height: 2.75rem;
		padding: 0 0.8rem;
		border: 0;
		border-radius: 0 1.2rem 1.2rem 0;
		background: var(--surface);
		color: var(--text);
		font: 600 1.0625rem var(--body);
		text-align: center;
	}

	.other input::placeholder {
		color: var(--muted);
	}

	.other input:not(:placeholder-shown) {
		background: var(--text);
		color: var(--ground);
	}

	.buttons {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 2rem;
	}

	.ideas {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
	}

	.ideas button {
		min-height: 2.75rem;
		padding: 0.5rem 1.1rem;
		border: 0;
		border-radius: 1.4rem 1.4rem 0.3rem;
		background: var(--raised);
		color: var(--text);
		font: 550 1rem / 1.35 var(--body);
		text-align: left;
		cursor: pointer;
	}

	.ideas button:hover {
		background: var(--accent);
		color: var(--on-accent);
	}

	h2 {
		margin: 0 0 1rem;
		font: 650 1.25rem / 1.3 var(--display);
	}

	section {
		margin-top: 1rem;
		padding-top: 1.75rem;
		border-top: 1px solid var(--separator);
	}
</style>
