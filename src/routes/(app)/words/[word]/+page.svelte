<script lang="ts">
	import CardFace from '#lib/components/CardFace.svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Level from '#lib/components/Level.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Page from '#lib/components/Page.svelte';
	import Save from '#lib/components/Save.svelte';
	import SayIt from '#lib/components/SayIt.svelte';
	import Speak from '#lib/components/Speak.svelte';
	import {
		formatInterval,
		LEVEL_NAMES,
		LINK_NAMES,
		RATINGS,
		WORD_KINDS,
		type Direction
	} from '#lib/words.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const { word } = $derived(data);
	const text = $derived(form?.text ?? word);
	const paused = $derived(data.cards.length > 0 && data.cards.every((card) => card.suspended));
	const hasCard = $derived(data.cards.length > 0 && Boolean(word.meaning));
	const answered = $derived(data.cards.some(({ reps }) => reps));

	const DAY = 24 * 60 * 60_000;
	const NAMES: Record<Direction, string> = {
		recognise: 'Word to meaning',
		produce: 'Meaning to word'
	};
	const KINDS: Record<(typeof WORD_KINDS)[number], string> = {
		noun: 'Noun',
		verb: 'Verb',
		adjective: 'Adjective',
		adverb: 'Adverb',
		phrase: 'Phrase',
		other: 'Other'
	};
	function dueName(days: number | null) {
		if (days === null) return 'New';
		if (days <= 0) return 'Due today';
		return days === 1 ? 'Tomorrow' : `In ${formatInterval(days * DAY)}`;
	}
	const ago = (days: number) =>
		days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : `${formatInterval(days * DAY)} ago`;
</script>

<svelte:head>
	<title>{word.term} – Tonguetied</title>
</svelte:head>

<Page
	title={word.term}
	titleLang={data.learning.code}
	back={{ href: '/words', name: 'Words' }}
>
	{#snippet actions()}
		{#if !hasCard}
			<Speak text={word.term} language={data.learning.code} />
			<SayIt
				text={word.term}
				language={data.learning.code}
				meaning={{ text: word.meaning, language: data.native }}
			/>
		{/if}
		<Menu label="This word">
			{#if word.known}
				<Form action="?/unknown">
					{#snippet children()}<button class="item">I don’t know it after all</button>{/snippet}
				</Form>
			{:else}
				<Form action="?/known">
					{#snippet children()}<button class="item">I know it</button>{/snippet}
				</Form>
				{#if data.cards.length}
					<Form action={paused ? '?/resume' : '?/pause'}>
						{#snippet children()}<button class="item">{paused ? 'Resume' : 'Pause'}</button>{/snippet}
					</Form>
				{/if}
			{/if}
			{#if data.cards.length === 1}
				<Form action="?/otherCard">
					{#snippet children()}<button class="item">Add the other direction</button>{/snippet}
				</Form>
			{/if}
			{#if answered}
				<details>
					<summary class="item">Start over</summary>
					<Form action="?/reset">
						{#snippet children()}
							<button class="item danger">Learn it from the beginning</button>
						{/snippet}
					</Form>
				</details>
			{/if}
			<details>
				<summary class="item">Delete</summary>
				<Form action="?/delete">
					{#snippet children()}<button class="item danger">Delete for good</button>{/snippet}
				</Form>
			</details>
		</Menu>
	{/snippet}

	<p class="level"><Level level={data.level} decorative /> {LEVEL_NAMES[data.level]}</p>
	<div class="word">
	<div class="side">
	{#if hasCard}
		<div class="card">
			<CardFace
				{word}
				direction="produce"
				side="back"
				design={data.design}
				lang={data.learning.code}
				native={data.native}
				speak
			/>
		</div>
	{:else if !data.cards.length && !word.known}
		<Form action="?/cards">
			{#snippet children()}<button class="button">Make flashcards</button>{/snippet}
		</Form>
	{/if}

	{#if data.links.length}
		<section aria-labelledby="links-title">
			<h2 id="links-title">Related</h2>
			<ul class="rows links">
				{#each data.links as { id, term, meaning, how } (id)}
					<li>
						<a href="/words/{id}">
							<b lang={data.learning.code} dir="auto">{term}</b>
							<span lang={data.native} dir="auto">{meaning}</span>
						</a>
						<small>{LINK_NAMES[how]}</small>
						{#if how === 'confusable' || how === 'similar'}
							<details>
								<summary class="link">Same word?</summary>
								<Form action="?/merge">
									{#snippet children()}
										<button class="link" name="other" value={id}>
											Merge into “{word.term}”
										</button>
									{/snippet}
								</Form>
							</details>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if data.cards.length}
		<section aria-labelledby="cards-title">
			<h2 id="cards-title">Flashcards</h2>
			<table class="panel">
				<tbody>
					{#each data.cards as { direction, dueIn, recall, lapses, suspended } (direction)}
						<tr>
							<th scope="row">{NAMES[direction]}</th>
							<td>{suspended ? 'Paused' : word.known ? 'Not asked' : dueName(dueIn)}</td>
							<td>{recall === null ? '' : `${Math.round(recall * 100)}% remembered`}</td>
							<td>{lapses ? `Forgotten ${lapses}×` : ''}</td>
						</tr>
					{/each}
				</tbody>
			</table>
			{#if data.history.length}
				<details>
					<summary class="link">Answers so far</summary>
					<ol class="history">
						{#each data.history as { at, rating, direction, interval, daysAgo } (at.getTime() + direction)}
							<li>
								<span>{ago(daysAgo)}</span>
								<b>{RATINGS[rating - 1]?.name}</b>
								<span>{interval ? `next in ${formatInterval(interval * DAY)}` : ''}</span>
							</li>
						{/each}
					</ol>
				</details>
			{/if}
		</section>
	{/if}

	{#if word.lessonId || word.textId || word.ankiDeck}
		<div class="from">
			{#if word.lessonId}
				<a class="chip" href="/lessons/{word.lessonId}"><Icon name="lessons" /> The lesson it is from</a>
			{/if}
			{#if word.textId}
				<a class="chip" href="/reading/{word.textId}"><Icon name="reading" /> The text it is from</a>
			{/if}
			{#if word.ankiDeck}<p class="muted">In Anki: {word.ankiDeck}</p>{/if}
		</div>
	{/if}
	</div>

	<section class="panel" aria-labelledby="edit-title">
		<h2 id="edit-title">Edit</h2>
		<Form action="?/save">
			{#snippet children(pending)}
				<Field
					name="term"
					label={data.learning.name}
					value={text.term}
					error={form?.termError}
					lang={data.learning.code}
					autocomplete="off"
					maxlength={200}
				/>
				{#if form?.same}<a class="link" href="/words/{form.same}">Go to that word</a>{/if}
				<Field
					name="meaning"
					label="Meaning"
					value={text.meaning}
					error={form?.meaningError}
					lang={data.native}
					autocomplete="off"
					maxlength={500}
				/>
				<Field name="example" label="Example" value={text.example} lang={data.learning.code} autocomplete="off" required={false} />
				<Field name="exampleMeaning" label="Meaning of the example" value={text.exampleMeaning} lang={data.native} autocomplete="off" required={false} />
				<Field name="note" label="Note" value={text.note} lang={data.native} autocomplete="off" required={false} />
				<Field name="topic" label="Topic" value={text.topic} list="word-topics" autocomplete="off" maxlength={60} required={false} />
				<datalist id="word-topics">
					{#each data.topics as topic (topic)}<option value={topic}></option>{/each}
				</datalist>
				<label class="kind">
					<span>Part of speech</span>
					<select name="kind" value={text.kind}>
						{#each WORD_KINDS as kind (kind)}<option value={kind}>{KINDS[kind]}</option>{/each}
					</select>
				</label>
				<Save label="Save" {pending} saved={form?.saved} />
			{/snippet}
		</Form>
	</section>
	</div>
</Page>

<style>
	.level {
		display: flex;
		margin-top: -1.5rem;
		align-items: center;
		gap: 0.6rem;
		color: var(--muted);
	}

	.word {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
		align-items: start;
		gap: 1.5rem;
	}

	.side {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.5rem;
	}

	.side:empty {
		display: none;
	}

	/* The card lies on the page itself; its own ground is for Anki. */
	.card :global(.tt) {
		padding: 0;
		background: none;
	}

	.card :global(.tt-card) {
		max-width: none;
		min-height: 18rem;
	}

	h2 {
		margin-bottom: 0.75rem;
	}

	.panel > h2 {
		margin: 0;
	}

	.links li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 1.25rem;
		padding-inline: clamp(1.1rem, 4vw, 1.5rem);
	}

	.links a {
		display: grid;
		flex: 1 1 10rem;
		padding-block: 0.7rem;
		font-weight: 400;
		text-decoration: none;
		overflow-wrap: anywhere;
	}

	.links a:hover b {
		text-decoration: underline;
	}

	.links span {
		color: var(--muted);
		font-size: 0.95rem;
	}

	.links summary {
		color: var(--muted);
		font-weight: 500;
		font-size: 0.95rem;
	}

	table,
	tbody {
		display: grid;
		gap: 0;
	}

	table {
		padding-block: 0.4rem;
	}

	tr {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1.5rem;
		padding-block: 0.7rem;
	}

	tr + tr {
		border-top: 1px solid var(--separator);
	}

	th {
		flex: 1 0 10rem;
		font-weight: 600;
		text-align: start;
	}

	td {
		padding: 0;
		color: var(--muted);
	}

	td:empty {
		display: none;
	}

	.history li {
		display: grid;
		grid-template-columns: 7rem 4rem 1fr;
		gap: 0.75rem;
		padding-block: 0.25rem;
		color: var(--muted);
	}

	.history b {
		color: var(--text);
		font-weight: 600;
	}

	.from {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem;
	}

	.kind {
		display: grid;
		gap: 0.4rem;
		font-weight: 650;
	}
</style>
