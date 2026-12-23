<script lang="ts">
	// What somebody did somewhere, each a way back to it. The first few, and the rest on demand.
	import type { Trace } from '#lib/server/road.ts';
	import Icon from './Icon.svelte';

	let { traces, lang }: { traces: Dated[]; lang: string } = $props();

	/** `day` is a day on the calendar of the learner, in UTC. */
	type Dated = Trace & { day: Date };
	const FIRST = 4;
	const date = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', timeZone: 'UTC' });
</script>

{#snippet rows(some: Dated[])}
	<ul>
		{#each some as { href, icon, title, isLearned, detail, at, day } (href)}
			<li>
				<!-- Opening a text has its words explained, so it must not happen on the way of the mouse. -->
				<a {href} data-sveltekit-preload-data="tap">
					<Icon name={icon} />
					<span class="what">
						<span lang={isLearned ? lang : undefined} dir="auto">{title}</span>
						{#if detail}<small>{detail}</small>{/if}
					</span>
					<small><time datetime={at.toISOString()}>{date.format(day)}</time></small>
				</a>
			</li>
		{/each}
	</ul>
{/snippet}

{@render rows(traces.slice(0, FIRST))}
{#if traces.length > FIRST}
	<details>
		<summary class="link">Earlier</summary>
		{@render rows(traces.slice(FIRST))}
	</details>
{/if}

<style>
	li {
		border-top: 1px solid var(--separator);
	}

	a {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.8rem;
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
		flex: 1 1 7rem;
		flex-wrap: wrap;
		gap: 0 0.7rem;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	time {
		white-space: nowrap;
	}
</style>
