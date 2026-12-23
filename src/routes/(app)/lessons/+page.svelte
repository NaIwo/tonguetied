<script lang="ts">
	import Page from '#lib/components/Page.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const date = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' });
</script>

<svelte:head>
	<title>Lessons – Tonguetied</title>
</svelte:head>

<Page title="Lessons">
	{#snippet actions()}
		{#if data.lessons.length}<a class="button" href="/today">New lesson</a>{/if}
	{/snippet}

	{#if data.lessons.length}
		<ul class="rows">
			{#each data.lessons as { id, title, usedAt } (id)}
				<li>
					<a href="/lessons/{id}">
						<span lang={data.explainedIn} dir="auto">{title}</span>
						<small><time datetime={usedAt.toISOString()}>{date.format(usedAt)}</time></small>
					</a>
				</li>
			{/each}
		</ul>
	{:else}
		<section class="panel">
			<h2>No lessons yet</h2>
			<div><a class="button" href="/today">New lesson</a></div>
		</section>
	{/if}
</Page>

<style>
	span {
		flex: 1;
		min-width: 0;
	}
</style>
