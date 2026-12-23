<script lang="ts">
	// Where something was looked up. Named by the site, as titles are written by strangers.
	let { sources }: { sources: string[] } = $props();

	const siteOf = (address: string) => new URL(address).hostname.replace(/^www\./, '');
</script>

{#if sources.length}
	<ul aria-label="Sources" lang="en" dir="ltr">
		{#each sources as address (address)}
			<li><a href={address} target="_blank" rel="noopener noreferrer">{siteOf(address)}</a></li>
		{/each}
	</ul>
{/if}

<style>
	ul {
		display: flex;
		flex-wrap: wrap;
		column-gap: 1.1rem;
	}

	a {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		color: var(--muted);
		font-size: 0.95rem;
		overflow-wrap: anywhere;
	}

	a:hover {
		color: var(--text);
	}
</style>
