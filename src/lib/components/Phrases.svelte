<script lang="ts">
	// Words and phrases that can be saved with one tap each.
	import Form from './Form.svelte';
	import Icon from './Icon.svelte';

	type Props = {
		/** `use` tells when a phrase is said; with it, each has a line of its own. */
		phrases: { term: string; isSaved: boolean; use?: string }[];
		lang: string;
		useLang?: string;
		/** Where they are from; sent along. */
		from: Record<string, string>;
		/** The address of the action, when the page has something else in its address. */
		action?: string;
	};
	let { phrases, lang, useLang, from, action = '?/save' }: Props = $props();
	const isList = $derived(phrases.some(({ use }) => use));
</script>

<Form {action} keepLatest>
	{#snippet children(_pending, choice)}
		{#each Object.entries(from) as [name, value] (name)}
			<input type="hidden" {name} {value} />
		{/each}
		<ul aria-label="Save to words" class={isList ? 'list' : 'chips'} {lang}>
			{#each phrases as { term, isSaved, use } (term)}
				{const done = $derived(isSaved || choice === term)}
				<li>
					<button name="term" value={term} class={['chip', { done }]} disabled={isSaved}>
						<span>
							<span class="term" dir="auto">{term}</span>
							{#if use}<span class="use" lang={useLang} dir="auto">{use}</span>{/if}
						</span>
						<Icon name={done ? 'check' : 'plus'} />
						{#if isSaved}<span class="visually-hidden" lang="en">saved</span>{/if}
					</button>
				</li>
			{/each}
		</ul>
	{/snippet}
</Form>

<style>
	li {
		max-width: 100%;
	}

	.chip {
		padding-right: 0.8rem;
	}

	@media (hover: hover) {
		.chip:hover .use {
			color: inherit;
		}
	}

	.done {
		background: var(--surface);
		cursor: default;
	}

	.done :global(svg) {
		color: var(--success);
	}

	.list {
		border-radius: 1.1rem 1.1rem 1.1rem 0.3rem;
		background: var(--ground);
		overflow: hidden;
	}

	.list li + li {
		border-top: 1px solid var(--separator);
	}

	.list .chip {
		justify-content: space-between;
		width: 100%;
		padding: 0.55rem 1rem;
		border-radius: 0;
	}

	.list .chip:not(:hover),
	.list .done {
		background: none;
	}

	.use {
		display: block;
		color: var(--muted);
		font-weight: 400;
		font-size: 0.95rem;
	}
</style>
