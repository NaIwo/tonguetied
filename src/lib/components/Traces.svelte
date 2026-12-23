<script lang="ts">
	// What somebody did somewhere, each a way back to it. The first few, and the rest on demand.
	import type { Trace } from '#lib/server/road.ts';
	import Icon from './Icon.svelte';

	let { traces, lang }: { traces: Trace[]; lang: string } = $props();

	const FIRST = 4;
	const date = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' });
</script>

{#snippet rows(some: Trace[])}
	<ul>
		{#each some as { href, icon, title, isLearned, detail, at } (href)}
			<li>
				<!-- Opening a text has its words explained, so it must not happen on the way of the mouse. -->
				<a {href} data-sveltekit-preload-data="tap">
					<Icon name={icon} />
					<span class="what">
						<span lang={isLearned ? lang : undefined} dir="auto">{title}</span>
						{#if detail}<small>{detail}</small>{/if}
					</span>
					<small><time datetime={at.toISOString()}>{date.format(at)}</time></small>
				</a>
			</li>
		{/each}
	</ul>
{/snippet}

{@render rows(traces.slice(0, FIRST))}
{#if traces.length > FIRST}
	<details>
		<summary class="link">{traces.length - FIRST} more</summary>
		{@render rows(traces.slice(FIRST))}
	</details>
{/if}

<style>
	li {
		border-top: 1px solid var(--separator);
	}

	a {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		min-height: 2.9rem;
		padding-block: 0.45rem;
		font-weight: 600;
		line-height: 1.35;
		text-decoration: none;
	}

	a > :global(svg) {
		color: var(--muted);
	}

	a:hover span span {
		text-decoration: underline;
	}

	.what {
		display: flex;
		flex: 1;
		flex-wrap: wrap;
		gap: 0 0.7rem;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	time {
		white-space: nowrap;
	}
</style>
