<script lang="ts">
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import JobWatcher from '#lib/components/JobWatcher.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const date = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' });
</script>

<svelte:head>
	<title>Teacher – Tonguetied</title>
</svelte:head>

<JobWatcher job={data.job} url="/teacher/events" />

<main>
	<h1>{data.learning.name} <span>{data.level}</span></h1>

	<section aria-labelledby="topics-title">
		<h2 id="topics-title">New lesson</h2>
		<Form action="?/start">
			{#snippet children(pending)}
				<Field
					name="topic"
					label="Topic"
					value={form?.topic ?? ''}
					error={form?.error}
					autocomplete="off"
				/>
				<div class="actions">
					<button class="button">{pending ? 'Starting…' : 'Start'}</button>
					<button class="link" formaction="?/surprise">Choose for me</button>
				</div>
			{/snippet}
		</Form>

		{#if data.topics.length}
			<Form action="?/start">
				{#snippet children()}
					<ul class="topics" lang={data.native}>
						{#each data.topics as { title, reason } (title)}
							<li>
								<button name="topic" value={title}>
									<span class="title">{title}</span>
									<span>{reason}</span>
								</button>
							</li>
						{/each}
					</ul>
				{/snippet}
			</Form>
		{/if}

		<div role="status">
			{#if data.job}<p class="muted">Looking for topics…</p>{/if}
			{#if data.failure}<p class="error">{data.failure}</p>{/if}
		</div>
		{#if !data.job}
			<Form action="?/topics">
				{#snippet children()}
					<button class="link">{data.topics.length ? 'Other topics' : 'Suggest topics'}</button>
				{/snippet}
			</Form>
		{/if}
	</section>

	{#if data.lessons.length}
		<section aria-labelledby="lessons-title">
			<h2 id="lessons-title">Lessons</h2>
			<ul class="lessons">
				{#each data.lessons as { id, title, usedAt } (id)}
					<li>
						<a href="/teacher/{id}">{title}</a>
						<time datetime={usedAt.toISOString()}>{date.format(usedAt)}</time>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</main>

<style>
	main {
		display: grid;
		gap: 3rem clamp(2rem, 6vw, 6rem);
		width: min(100%, 80rem);
		margin-inline: auto;
		padding: 1.5rem var(--gutter) 5rem;
	}

	main > * {
		min-width: 0;
	}

	h1 {
		margin: 0;
		font: 700 clamp(1.75rem, 6vw, 2.5rem) / 1.15 var(--display);
		letter-spacing: -0.04em;
	}

	h1 span {
		color: var(--accent);
	}

	h2 {
		margin: 0;
		font: 650 1.25rem / 1.3 var(--display);
		letter-spacing: -0.03em;
	}

	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.25rem;
	}

	section > :global(form) {
		justify-items: start;
	}

	section > :global(form > *) {
		width: 100%;
	}

	section > :global(form > .link) {
		width: auto;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1.5rem;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.topics {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
		gap: 0.65rem;
	}

	.topics button {
		display: grid;
		align-content: start;
		gap: 0.3rem;
		width: 100%;
		height: 100%;
		padding: 1rem 1.2rem 1.1rem;
		border: 2px solid transparent;
		border-radius: 1.4rem 1.4rem 1.4rem 0.3rem;
		background: var(--surface);
		color: var(--muted);
		font: 400 1rem / 1.45 var(--body);
		text-align: left;
		overflow-wrap: anywhere;
		cursor: pointer;
	}

	.topics button:hover {
		border-color: var(--muted);
	}

	.title {
		color: var(--text);
		font-weight: 650;
	}

	[role='status']:empty {
		display: none;
	}

	[role='status'] p {
		margin: 0;
	}

	.muted,
	time {
		color: var(--muted);
	}

	.error {
		color: var(--error);
		font-weight: 550;
		overflow-wrap: anywhere;
	}

	.lessons li {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 1rem;
		padding-block: 0.7rem;
		border-bottom: 1px solid var(--surface);
	}

	.lessons a {
		min-width: 0;
		text-decoration: none;
		overflow-wrap: anywhere;
	}

	.lessons a:hover {
		text-decoration: underline;
	}

	time {
		flex: none;
		font-size: 0.925rem;
	}

	@media (min-width: 60rem) {
		main {
			grid-template-columns: 3fr 2fr;
		}

		h1 {
			grid-column: 1 / -1;
		}
	}
</style>
