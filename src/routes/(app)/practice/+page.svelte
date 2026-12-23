<script lang="ts">
	import Form from '#lib/components/Form.svelte';
	import GoOn from '#lib/components/GoOn.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import Next from '#lib/components/Next.svelte';
	import Page from '#lib/components/Page.svelte';
	import Segments from '#lib/components/Segments.svelte';
	import Topic from '#lib/components/Topic.svelte';
	import { ABOUT_MAX, MODE_NAMES } from '#lib/exercises/types.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Practice – Tonguetied</title>
</svelte:head>

<Page title="Practice">
	{#snippet actions()}
		<Menu><a class="item" href="/settings/practice">Settings</a></Menu>
	{/snippet}

	{#if data.unfinished}
		{const { id, ...round } = $derived(data.unfinished)}
		<GoOn href="/practice/{id}" {...round} />
	{/if}

	<Form action="?/start">
		{#snippet children(pending, choice)}
			<div class="ways">
				<Next title={data.unit ?? 'A mix'} pending={pending && !choice} error={form?.error}>
					<Segments
						name="mode"
						label="How to answer"
						hideLabel
						options={MODE_NAMES}
						value={form?.mode ?? data.mode}
					/>
				</Next>

				<div class="others">
					<section class="panel" aria-label="Something else">
						<Topic
							placeholder="A topic, a rule, some words"
							value={form?.about}
							error={form?.aboutError}
							max={ABOUT_MAX}
							button="Practise it"
						/>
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
	.ways {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.1rem;
	}

	.others {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.1rem;
	}

	.kinds {
		display: grid;
		gap: 0.8rem;
		margin-top: 0.5rem;
	}

	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 8rem), 1fr));
		gap: 0.6rem;
	}

	.tile {
		min-height: 3.75rem;
		padding: 0.8rem 1.1rem;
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
	}
</style>
