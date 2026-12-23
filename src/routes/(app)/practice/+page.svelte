<script lang="ts">
	import Beginning from '#lib/components/Beginning.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import News from '#lib/components/News.svelte';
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
	{#snippet actions()}
		<Menu><a class="item" href="/settings/practice">Settings</a></Menu>
	{/snippet}

	<News way="practice" />
	<Beginning
		open={data.open}
		unit={data.unit}
		otherwise="A mix"
		sent={form}
		placeholder="A topic, a rule, some words"
		max={ABOUT_MAX}
	>
		<Segments
			name="mode"
			label="How to answer"
			hideLabel
			options={MODE_NAMES}
			value={form?.mode ?? data.mode}
		/>
		{#snippet below()}
			<section class="kinds" aria-labelledby="kinds-title">
				<h2 id="kinds-title">Only one kind</h2>
				<div class="tiles">
					{#if data.mistakes}
						<button class="tile mistakes" name="mistakes" value={data.yourMistakes}>
							{data.yourMistakes} <small>{data.mistakes}</small>
						</button>
					{/if}
					{#each data.kinds as { kind, name } (kind)}
						<button class="tile" name="kind" value={kind}>{name}</button>
					{/each}
				</div>
			</section>
		{/snippet}
	</Beginning>
</Page>

<style>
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
		.kinds {
			grid-column: 1 / -1;
		}
	}
</style>
