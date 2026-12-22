<script lang="ts">
	// What can be done with text that is marked in the lesson. Without JavaScript the same is under
	// each message.
	import { untrack } from 'svelte';
	import Form from '#lib/components/Form.svelte';
	import { TERM_MAX, TEXT_MAX } from '#lib/words.ts';

	// Messages have their id in data-message; the summary has an empty one.
	type Props = {
		lang: string;
		/** What became of the word saved last. */
		notice: string;
		onask: (message: string, quote: string) => void;
	};
	let { lang, notice, onask }: Props = $props();

	const WORDS_MAX = 8;
	let marked = $state({ message: '', text: '' });
	let bar = $state<HTMLElement>();

	/** Saved from what is marked now. */
	let picked = $state<string[]>([]);

	const words = $derived.by(() => {
		const segments = [...new Intl.Segmenter(lang, { granularity: 'word' }).segment(marked.text)];
		const found = segments.flatMap(({ segment, isWordLike }) => (isWordLike ? [segment] : []));
		const unique = [...new Map(found.map((word) => [word.toLowerCase(), word])).values()];
		return unique.length > 1 && unique.length <= WORDS_MAX ? unique : [];
	});
	const terms = $derived([...(marked.text.length <= TERM_MAX ? [marked.text] : []), ...words]);

	function read() {
		const selection = getSelection();
		const messageOf = (node: Node | null | undefined) =>
			(node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>('[data-message]');
		const message = messageOf(selection?.anchorNode);
		const text = (selection?.toString() ?? '')
			.replace(/\s+/g, ' ')
			.replace(/^[\s¡¿"'„“«(.,]+|[\s.,:;!?…"'”“»)]+$/g, '');
		const isOurs =
			selection && !selection.isCollapsed && message &&
			message === messageOf(selection.focusNode) && /\p{L}/u.test(text);
		marked =
			isOurs && text.length <= TEXT_MAX
				? { message: message.dataset.message ?? '', text }
				: { message: '', text: '' };
		picked = [];
	}

	let timer: ReturnType<typeof setTimeout>;
	/** Waits until the finger or the mouse has stopped. */
	function onselectionchange() {
		clearTimeout(timer);
		// Using the bar with the keyboard may take the selection away.
		if (bar?.contains(document.activeElement)) return;
		// So does saving a word, but there may be more to save.
		if (picked.length && getSelection()?.isCollapsed) return;
		timer = setTimeout(read, 250);
	}
	function onpointerdown({ target }: PointerEvent) {
		if (picked.length && target instanceof Node && !bar?.contains(target)) close();
	}
	const close = () => {
		getSelection()?.removeAllRanges();
		marked = { message: '', text: '' };
		picked = [];
	};

	$effect(() => {
		if (notice) untrack(() => marked.text && terms.length === 1 && close());
	});

	/** Pressing a button must not take the selection away. */
	const keep = (event: Event) => event.preventDefault();
</script>

<svelte:document {onselectionchange} {onpointerdown} />

<p class={['notice', { shown: notice }]} role="status">{notice}</p>

{#if marked.text}
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		class="bar"
		role="toolbar"
		tabindex="-1"
		aria-label="Marked text"
		bind:this={bar}
		onpointerdown={keep}
		onmousedown={keep}
		onkeydown={(event) => event.key === 'Escape' && close()}
	>
		{#if terms.length}
			<Form action="?/save" keepLatest>
				{#snippet children()}
					<input type="hidden" name="message" value={marked.message} />
					<p>Save to words</p>
					<div class="terms" {lang}>
						{#each terms as term (term)}
							<button
								name="term"
								value={term}
								class={{ picked: picked.includes(term) }}
								onclick={() => (picked = [...picked, term])}>{term}</button
							>
						{/each}
					</div>
				{/snippet}
			</Form>
		{/if}
		{#if marked.message}<button
			class="ask"
			onclick={() => {
				onask(marked.message, marked.text);
				close();
			}}>Ask about it</button
		>{/if}
	</div>
{/if}

<style>
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(0.5rem);
		}
	}

	.bar {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
		max-height: 45svh;
		overflow-y: auto;
		padding: 0.8rem 1rem 1rem;
		border-radius: 1.4rem 1.4rem 1.4rem 0.3rem;
		background: var(--raised);
		box-shadow: 0 0.5rem 2rem #000a;
		animation: arrive 0.15s ease-out;
	}

	.bar :global(form) {
		gap: 0.5rem;
	}

	p {
		margin: 0;
		color: var(--muted);
		font-size: 0.95rem;
	}

	.notice {
		width: fit-content;
	}

	.shown {
		margin-bottom: 0.5rem;
		padding: 0.6rem 1.1rem;
		border-radius: 1.3rem 1.3rem 1.3rem 0.3rem;
		background: var(--text);
		color: var(--ground);
		font-weight: 600;
	}

	.terms {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	button {
		min-height: 2.75rem;
		max-width: 100%;
		padding: 0.35rem 1rem;
		border: 0;
		border-radius: 1.3rem 1.3rem 1.3rem 0.3rem;
		background: var(--ground);
		color: var(--text);
		font: 600 1rem / 1.3 var(--body);
		text-align: start;
		overflow-wrap: anywhere;
		cursor: pointer;
	}

	.picked {
		color: var(--success);
	}

	button:hover {
		background: var(--accent);
		color: var(--on-accent);
	}

	.ask {
		justify-self: start;
	}
</style>
