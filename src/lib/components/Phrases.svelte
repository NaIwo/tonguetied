<script lang="ts">
	// Words and phrases that can be saved with one tap each.
	import Form from './Form.svelte';

	type Props = {
		/** `use` tells when a phrase is said; with it, each has a line of its own. */
		phrases: { term: string; isSaved: boolean; use?: string }[];
		lang: string;
		useLang?: string;
		/** Where they are from; sent along. */
		from: Record<string, string>;
	};
	let { phrases, lang, useLang, from }: Props = $props();
	const isList = $derived(phrases.some(({ use }) => use));
</script>

<Form action="?/save" keepLatest>
	{#snippet children(_pending, choice)}
		{#each Object.entries(from) as [name, value] (name)}
			<input type="hidden" {name} {value} />
		{/each}
		<ul aria-label="Save to words" class={{ list: isList }} {lang}>
			{#each phrases as { term, isSaved, use } (term)}
				{const done = $derived(isSaved || choice === term)}
				<li>
					<button name="term" value={term} class={{ done }} disabled={isSaved}>
						<span>
							<span class="term" dir="auto">{term}</span>
							{#if use}<span class="use" lang={useLang} dir="auto">{use}</span>{/if}
						</span>
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d={done ? 'm5 13 4.5 4.5L19 7' : 'M12 5v14M5 12h14'} />
						</svg>
						{#if isSaved}<span class="visually-hidden" lang="en">saved</span>{/if}
					</button>
				</li>
			{/each}
		</ul>
	{/snippet}
</Form>

<style>
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		max-width: 100%;
	}

	button {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		max-width: 100%;
		min-height: 2.75rem;
		padding: 0.35rem 0.8rem 0.35rem 1rem;
		border: 0;
		border-radius: 1.3rem 1.3rem 1.3rem 0.3rem;
		background: var(--raised);
		color: var(--text);
		font: 600 1rem / 1.3 var(--body);
		text-align: start;
		overflow-wrap: anywhere;
		cursor: pointer;
	}

	/* On a phone the last one would stay lit after it has been tapped. */
	@media (hover: hover) {
		button:not(.done):hover,
		button:not(.done):hover .use {
			background: var(--accent);
			color: var(--on-accent);
		}
	}

	.done {
		background: var(--surface);
		cursor: default;
	}

	.list {
		display: grid;
		gap: 0;
		border-radius: 1.2rem 1.2rem 1.2rem 0.3rem;
		background: var(--ground);
		overflow: hidden;
	}

	.list li + li {
		border-top: 1px solid var(--separator);
	}

	.list button,
	.list .done {
		justify-content: space-between;
		width: 100%;
		padding: 0.55rem 1rem;
		border-radius: 0;
		background: none;
	}

	.use {
		display: block;
		color: var(--muted);
		font-weight: 400;
		font-size: 0.95rem;
	}

	svg {
		flex: none;
		width: 1.1rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.done svg {
		color: var(--success);
	}
</style>
