<script lang="ts">
	// Shows text written by Claude. It is turned into elements here and never into HTML, so nothing
	// in it can run; links and images come out as plain text.
	import { lexer, type Token, type Tokens } from 'marked';
	import { settled } from '#lib/live-markdown.ts';
	import Speak from './Speak.svelte';

	type Props = {
		text: string;
		/** Language of the words in bold, when it differs from the rest. */
		boldLang?: string;
		/** The text is still being written. */
		live?: boolean;
	};
	let { text, boldLang, live = false }: Props = $props();

	/** Even in a finished text the last bold words may not be closed. */
	const closed = $derived(
		live ? settled(text) : text.split('**').length % 2 ? text : `${text}**`
	);

	const childrenOf = (token: Token): Token[] => ('tokens' in token && token.tokens) || [];

	/** Only the words, without any marks. */
	const plain = (token: Token): string =>
		childrenOf(token).length
			? childrenOf(token).map(plain).join('')
			: 'text' in token
				? String(token.text)
				: token.raw;

	/** The lines of a quote: each is an example, usually a phrase in bold and its translation. */
	function linesOf(quote: Token) {
		const lines: Token[][] = [];
		for (const block of childrenOf(quote)) {
			lines.push([]);
			for (const token of childrenOf(block).length ? childrenOf(block) : [block])
				if (token.type === 'br') lines.push([]);
				else lines.at(-1)?.push(token);
		}
		return lines
			.filter((line) => line.some(({ raw }) => raw.trim()))
			.map(([first, ...rest]) =>
				first?.type === 'strong' && rest.every(({ type }) => type !== 'strong')
					? { phrase: first, rest }
					: { phrase: null, rest: first ? [first, ...rest] : [] }
			);
	}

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

{#snippet examples(quote: Token)}
	<ul class="examples">
		{#each linesOf(quote) as { phrase, rest }, index (index)}
			<li>
				{#if phrase}<strong lang={boldLang}>{@render inline(childrenOf(phrase))}</strong>{/if}
				{#if rest.length}<span>{@render inline(rest)}</span>{/if}
				{#if phrase && boldLang && !live}
					<div class="speak"><Speak text={plain(phrase)} language={boldLang} /></div>
				{/if}
			</li>
		{/each}
	</ul>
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
			{#if table.header.some(({ text }) => text)}
				<thead>
					<tr>
						{#each table.header as cell, index (index)}
							<th scope="col">{@render inline(cell.tokens)}</th>
						{/each}
					</tr>
				</thead>
			{/if}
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
			{#if childrenOf(token).every(({ type }) => type === 'paragraph' || type === 'space')}
				{@render examples(token)}
			{:else}
				{@render blocks(childrenOf(token))}
			{/if}
		{:else if token.type === 'text'}
			{@render inline(childrenOf(token).length ? childrenOf(token) : [token])}
		{:else if token.type === 'heading'}
			<p class="label">{@render inline(childrenOf(token))}</p>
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

	/* The parts of an explanation, to skim. */
	.label {
		margin-bottom: -0.45rem;
		color: var(--muted);
		font-size: 0.875rem;
		font-weight: 600;
	}

	.label:not(:first-child) {
		margin-top: 0.35rem;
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

	ol {
		list-style: decimal;
	}

	li::marker {
		color: var(--muted);
	}

	strong {
		font-weight: 700;
	}

	/* What there is to learn stands out from the talk. */
	.examples,
	.table {
		padding: 0.35rem 1.1rem;
		border-radius: 1.1rem 1.1rem 1.1rem 0.3rem;
		background: var(--surface);
	}

	.examples {
		gap: 0;
		list-style: none;
	}

	.examples li {
		position: relative;
		display: grid;
		padding-block: 0.6rem;
	}

	.examples li:has(.speak > :global(*)) {
		padding-inline-end: 2.5rem;
	}

	.speak {
		position: absolute;
		inset: 0.45rem -0.6rem auto auto;
	}

	.examples li + li {
		border-top: 1px solid var(--separator);
	}

	.examples strong {
		font-size: 1.1em;
		font-weight: 600;
		line-height: 1.4;
	}

	.examples strong + span {
		color: var(--muted);
		font-size: 0.95rem;
	}

	.table {
		overflow-x: auto;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		line-height: 1.4;
	}

	th,
	td {
		padding: 0.5rem 1rem 0.5rem 0;
		text-align: start;
		vertical-align: baseline;
		overflow-wrap: normal;
	}

	th:last-child,
	td:last-child {
		padding-right: 0;
	}

	tr:not(:last-child) td,
	th {
		border-bottom: 1px solid var(--separator);
	}

	th {
		color: var(--muted);
		font-size: 0.925rem;
		font-weight: 550;
	}

	@media (max-width: 24rem) {
		.table {
			padding-inline: 0.8rem;
			font-size: 1rem;
		}

		th,
		td {
			padding-right: 0.6rem;
		}
	}
</style>
