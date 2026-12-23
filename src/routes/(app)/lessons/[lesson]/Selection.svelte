<script lang="ts">
	// What can be done with text that is marked in the lesson. Without JavaScript the same is under
	// each message.
	import { untrack } from 'svelte';
	import Form from '#lib/components/Form.svelte';
	import Speak from '#lib/components/Speak.svelte';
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
	const NOTHING = { message: '', text: '', isLearned: false };
	let marked = $state(NOTHING);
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
		const elementOf = (node?: Node | null) => (node instanceof Element ? node : node?.parentElement);
		const messageOf = (node?: Node | null) =>
			elementOf(node)?.closest<HTMLElement>('[data-message]');
		const message = messageOf(selection?.anchorNode);
		const text = (selection?.toString() ?? '')
			.replace(/\s+/g, ' ')
			.replace(/^[\s¡¿"'„“«(.,]+|[\s.,:;!?…"'”“»)]+$/g, '');
		const isOurs =
			selection && !selection.isCollapsed && message &&
			message === messageOf(selection.focusNode) && /\p{L}/u.test(text);
		// The explanations around it may be in another language.
		const around = isOurs ? selection.getRangeAt(0).commonAncestorContainer : null;
		const isLearned = elementOf(around)?.closest<HTMLElement>('[lang]')?.lang === lang;
		marked =
			isOurs && text.length <= TEXT_MAX
				? { message: message.dataset.message ?? '', text, isLearned }
				: NOTHING;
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
		marked = NOTHING;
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
					<div class="chips" {lang}>
						{#each terms as term (term)}
							<button
								name="term"
								value={term}
								class={['chip', { picked: picked.includes(term) }]}
								onclick={() => (picked = [...picked, term])}>{term}</button
							>
						{/each}
					</div>
				{/snippet}
			</Form>
		{/if}
		{#if marked.message || marked.isLearned}
			<div class="chips">
				{#if marked.message}<button
					class="chip"
					onclick={() => {
						onask(marked.message, marked.text);
						close();
					}}>Ask about it</button
				>{/if}
				{#if marked.isLearned}<Speak text={marked.text} language={lang} />{/if}
			</div>
		{/if}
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
		border-radius: var(--bubble);
		background: var(--raised);
		box-shadow: 0 0.5rem 2rem #000a;
		animation: arrive 0.15s ease-out;
	}

	.bar :global(form) {
		gap: 0.5rem;
	}

	p {
		color: var(--muted);
		font-size: 0.95rem;
	}

	.notice {
		width: fit-content;
	}

	.shown {
		margin-bottom: 0.5rem;
		padding: 0.6rem 1.1rem;
		border-radius: var(--bubble);
		background: var(--text);
		color: var(--ground);
		font-weight: 600;
	}

	.chip:not(:hover) {
		background: var(--ground);
	}

	.chip.picked:not(:hover) {
		color: var(--success);
	}
</style>
