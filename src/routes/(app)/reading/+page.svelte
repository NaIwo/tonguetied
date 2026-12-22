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
	<ul data-sveltekit-preload-data="false">
		{#each data.texts as { id, title, opening, position, pages, createdAt } (id)}
			<li>
				<a href="/reading/{id}">
					{#if title}
						<span lang={data.language} dir="auto">
							{title}
							<span class="opening">{withoutMarks(opening)}</span>
						</span>
					{:else}
						<span class="muted">Not finished</span>
					{/if}
					<small>
						{#if pages > 1}<span>{position} of {pages}</span>{/if}
						<time datetime={createdAt.toISOString()}>{date.format(createdAt)}</time>
					</small>
				</a>
			</li>
		{/each}
	</ul>
</Page>

<style>
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		border-top: 1px solid var(--separator);
	}

	a:not(.button) {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 1.25rem;
		padding-block: 0.9rem;
		font: 650 1.2rem / 1.35 var(--display);
		text-decoration: none;
	}

	a:not(.button):hover > span {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}

	a > span {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.opening {
		display: -webkit-box;
		overflow: hidden;
		font: 400 1rem / 1.45 var(--body);
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 1;
		line-clamp: 1;
	}

	.muted,
	.opening,
	small {
		color: var(--muted);
	}

	small {
		display: flex;
		flex: none;
		flex-wrap: wrap;
		justify-content: end;
		gap: 0 1rem;
		max-width: 45%;
		font: 400 0.925rem var(--body);
	}
</style>
