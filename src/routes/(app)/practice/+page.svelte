<script lang="ts">
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Page from '#lib/components/Page.svelte';
	import Segments from '#lib/components/Segments.svelte';
	import { ABOUT_MAX, MODE_NAMES } from '#lib/exercises/types.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Practice – Tonguetied</title>
</svelte:head>

<Page title="Practice">
	{#if data.unfinished}
		{const { id, title, done, total } = $derived(data.unfinished)}
		<ul class="rows">
			<li>
				<a href="/practice/{id}">
					<span class="open">Go on: <span dir="auto">{title}</span></span>
					{#if done}<small>{done} of {total}</small>{/if}
					<Icon name="next" />
				</a>
			</li>
		</ul>
	{/if}

	<Form action="?/start">
		{#snippet children(pending, choice)}
			<div class="ways">
				<section class="next" aria-labelledby="next-title">
					<h2 id="next-title">{data.unit ?? 'A mix'}</h2>
					<Segments
						name="mode"
						label="How to answer"
						hideLabel
						options={MODE_NAMES}
						value={form?.mode ?? data.mode}
					/>
					<button class="button">{pending && !choice ? 'Starting…' : 'Start'}</button>
					{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
				</section>

				<div class="others">
					<section class="topic" aria-label="Something else">
						<Field
							name="about"
							label="Something else"
							placeholder="A topic, a rule, some words"
							value={form?.about ?? ''}
							error={form?.aboutError}
							autocomplete="off"
							maxlength={ABOUT_MAX}
							required={false}
						/>
						<button class="button quiet">Practise it</button>
					</section>
					{#if data.mistakes}
						<button class="tile mistakes" name="mistakes" value={data.yourMistakes}>
							{data.yourMistakes} <small>{data.mistakes}</small>
						</button>
					{/if}
				</div>

				<section class="kinds" aria-labelledby="kinds-title">
					<h2 id="kinds-title">Only one kind</h2>
					<div class="tiles">
						{#each data.kinds as { kind, name } (kind)}
							<button class="tile" name="kind" value={kind}>{name}</button>
						{/each}
					</div>
				</section>
			</div>
		{/snippet}
	</Form>
</Page>

<style>
	.rows a {
		font-weight: 600;
	}

	.open {
		flex: 1;
		min-width: 0;
	}

	.rows a :global(svg) {
		margin-inline-end: -0.35rem;
		color: var(--line);
	}

	.ways {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.1rem;
	}

	/* What the page is for speaks from a bubble. */
	.next {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: end;
		justify-items: start;
		gap: 1.1rem;
		min-height: 15rem;
		padding: clamp(1.25rem, 5vw, 2.25rem);
		border-radius: 2.4rem 2.4rem 2.4rem 0.4rem;
		background: var(--surface);
	}

	.next h2 {
		font-size: clamp(1.7rem, 8vw, 2.6rem);
		line-height: 1.1;
	}

	.next .button {
		width: 100%;
	}

	.others {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.1rem;
	}

	.topic {
		display: grid;
		gap: 0.8rem;
		padding: clamp(1.1rem, 4vw, 1.75rem);
		border-radius: var(--bubble-large);
		background: var(--surface);
	}

	.topic .button {
		justify-self: start;
	}

	.kinds {
		display: grid;
		gap: 0.8rem;
		margin-top: 0.5rem;
	}

	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 9rem), 1fr));
		gap: 0.6rem;
	}

	.tile {
		min-height: 3.75rem;
		padding: 0.8rem 1.2rem;
		border: 0;
		border-radius: var(--bubble);
		background: var(--surface);
		color: var(--text);
		font: 650 1.1rem / 1.25 var(--display);
		text-align: start;
		overflow-wrap: anywhere;
		cursor: pointer;
	}

	.tile:hover {
		background: var(--raised);
	}

	.mistakes {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	@media (min-width: 64rem) {
		.ways {
			grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
		}

		.kinds {
			grid-column: 1 / -1;
		}

		.next .button {
			width: auto;
			min-width: 12rem;
		}
	}
</style>
