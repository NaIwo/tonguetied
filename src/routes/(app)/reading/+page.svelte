<script lang="ts">
	import Page from '#lib/components/Page.svelte';
	import { withoutMarks } from '#lib/reading.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const date = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' });
</script>

<svelte:head>
	<title>Reading – Tonguetied</title>
</svelte:head>

<Page title="Reading">
	{#snippet actions()}<a class="button" href="/reading/new">New text</a>{/snippet}

	<!-- Opening a text has its words explained, so it must not happen on the way of the mouse. -->
	<ul class="texts" data-sveltekit-preload-data="false">
		{#each data.texts as { id, title, opening, position, pages, createdAt } (id)}
			<li>
				<a href="/reading/{id}">
					{#if title}
						<h2 lang={data.language} dir="auto">{title}</h2>
						<p lang={data.language} dir="auto">{withoutMarks(opening)}</p>
					{:else}
						<h2 class="muted">Not finished</h2>
					{/if}
					<small>
						<time datetime={createdAt.toISOString()}>{date.format(createdAt)}</time>
						{#if pages > 1}<span>Page {position} of {pages}</span>{/if}
					</small>
				</a>
			</li>
		{/each}
	</ul>
</Page>

<style>
	.texts {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
		gap: 1rem;
	}

	/* A page of a book, with the beginning of the text on it. */
	a:not(.button) {
		display: grid;
		grid-template-rows: auto 1fr auto;
		gap: 0.6rem;
		height: 100%;
		padding: 1.3rem 1.4rem 1.2rem;
		border-radius: var(--bubble-large);
		background: var(--surface);
		font-weight: 400;
		text-decoration: none;
		overflow-wrap: anywhere;
	}

	a:not(.button):hover {
		background: var(--raised);
	}

	p {
		display: -webkit-box;
		overflow: hidden;
		color: var(--muted);
		font-size: 1rem;
		line-height: 1.5;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
	}

	small {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0 1rem;
		color: var(--muted);
	}

	@media (min-width: 40rem) {
		p {
			min-height: 6em;
			-webkit-line-clamp: 4;
			line-clamp: 4;
		}
	}
</style>
