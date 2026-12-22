<script lang="ts">
	import { page } from '$app/state';

	type Props = { lessons: { id: string; title: string; usedAt: Date }[]; lang: string };
	let { lessons, lang }: Props = $props();

	const date = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' });
</script>

<ul>
	{#each lessons as { id, title, usedAt } (id)}
		<li>
			<a href="/teacher/{id}" aria-current={page.params.lesson === id ? 'page' : undefined}>
				<span {lang}>{title}</span>
				<time datetime={usedAt.toISOString()}>{date.format(usedAt)}</time>
			</a>
		</li>
	{/each}
</ul>

<style>
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	a {
		display: flex;
		align-items: center;
		min-height: 2.75rem;
		justify-content: space-between;
		gap: 1rem;
		margin-inline: -0.9rem;
		padding: 0.6rem 0.9rem;
		border-radius: 1rem 1rem 1rem 0.3rem;
		font-weight: 500;
		line-height: 1.4;
		text-decoration: none;
	}

	a:hover,
	[aria-current] {
		background: var(--surface);
	}

	span {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	time {
		flex: none;
		color: var(--muted);
		font-size: 0.925rem;
		font-weight: 400;
	}
</style>
