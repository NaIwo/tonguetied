<script lang="ts">
	// Shows text written by Claude. It is turned into elements here and never into HTML, so nothing
	// in it can run; links and images come out as plain text.
	import { lexer, type Token, type Tokens } from 'marked';

	type Props = {
		text: string;
		/** Language of the words in bold, when it differs from the rest. */
		boldLang?: string;
	};
	let { text, boldLang }: Props = $props();

	/** While the text is still being written, its last bold words may not be closed yet. */
	const closed = $derived(text.split('**').length % 2 ? text : `${text}**`);

	const childrenOf = (token: Token): Token[] => ('tokens' in token && token.tokens) || [];

	const MAX_DEPTH = 12;
	const isDeep = (tokens: Token[], depth = 0): boolean =>
		depth > MAX_DEPTH ||
		tokens.some((token) =>
			isDeep([...childrenOf(token), ...('items' in token ? token.items : [])], depth + 1)
		);
	/** Null for text nested so deeply that taking it apart could end in a stack overflow. */
	const parsed = $derived.by(() => {
		try {
			const tokens = lexer(closed, { gfm: true, breaks: true });
			return isDeep(tokens) ? null : tokens;
		} catch {
			return null;
		}
	});
</script>

{#snippet inline(tokens: Token[])}
	{#each tokens as token, index (index)}
		{#if token.type === 'strong'}<strong lang={boldLang}>{@render inline(childrenOf(token))}</strong
			>{:else if token.type === 'em'}<em>{@render inline(childrenOf(token))}</em
			>{:else if token.type === 'del'}<del>{@render inline(childrenOf(token))}</del
			>{:else if token.type === 'br'}<br
			/>{:else if childrenOf(token).length}{@render inline(childrenOf(token))}{:else}{'text' in token
				? token.text
				: token.raw}{/if}
	{/each}
{/snippet}

{#snippet list(list: Tokens.List)}
	<svelte:element this={list.ordered ? 'ol' : 'ul'} start={list.start || undefined}>
		{#each list.items as item, index (index)}
			<li>{@render blocks(item.tokens)}</li>
		{/each}
	</svelte:element>
{/snippet}

{#snippet table(table: Tokens.Table)}
	<div class="table">
		<table>
			<thead>
				<tr>
					{#each table.header as cell, index (index)}
						<th scope="col">{@render inline(cell.tokens)}</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each table.rows as row, index (index)}
					<tr>
						{#each row as cell, index (index)}<td>{@render inline(cell.tokens)}</td>{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/snippet}

{#snippet blocks(tokens: Token[])}
	{#each tokens as token, index (index)}
		{#if token.type === 'list'}
			{@render list(token as Tokens.List)}
		{:else if token.type === 'table'}
			{@render table(token as Tokens.Table)}
		{:else if token.type === 'blockquote'}
			<blockquote>{@render blocks(childrenOf(token))}</blockquote>
		{:else if token.type === 'text'}
			{@render inline(childrenOf(token).length ? childrenOf(token) : [token])}
		{:else if token.type !== 'space' && token.type !== 'hr'}
			<p>{@render inline(childrenOf(token).length ? childrenOf(token) : [token])}</p>
		{/if}
	{/each}
{/snippet}

<div class="markdown">
	{#if parsed}{@render blocks(parsed)}{:else}<p>{text}</p>{/if}
</div>

<style>
	.markdown {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.7rem;
		overflow-wrap: anywhere;
	}

	p,
	ul,
	ol,
	blockquote {
		margin: 0;
	}

	ul,
	ol {
		display: grid;
		gap: 0.3rem;
		padding-left: 1.4rem;
	}

	ul {
		list-style: disc;
	}

	li::marker {
		color: var(--muted);
	}

	strong {
		font-weight: 700;
	}

	blockquote {
		padding-left: 1rem;
		border-left: 2px solid var(--line);
	}

	.table {
		overflow-x: auto;
	}

	table {
		border-collapse: collapse;
	}

	th,
	td {
		padding: 0.35rem 1.25rem 0.35rem 0;
		border-bottom: 1px solid var(--line);
		text-align: left;
		vertical-align: top;
		overflow-wrap: normal;
	}

	th {
		color: var(--muted);
		font-weight: 600;
	}
</style>
