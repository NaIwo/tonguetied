<script lang="ts">
	// Something to read while Claude writes, see server/meanwhile.ts. It stands above what is to come,
	// and goes when that is there. Whoever has had no time to read it keeps it until they go on. One is
	// enough for a page, and there is nothing to load for it.
	import Icon from './Icon.svelte';
	import Markdown from './Markdown.svelte';
	import Speak from './Speak.svelte';

	/** `waiting`: there is nothing to see yet of what they wait for. */
	let { waiting }: { waiting: boolean } = $props();

	/** Often it does not take that long, and nothing should flash then. In milliseconds. */
	const SOON = 1500;
	/** For a slow reader, who has to notice it first. */
	const readingTime = (text: string) => 3000 + text.length * 80;

	type Note = { text: string; lang: string; learning: string };
	let note = $state.raw<Note | null>(null);
	let shownAt = 0;
	let box = $state<HTMLElement>();
	/** Only then a screen reader says what is new here. */
	let hasAsked = $state(false);
	/** Not single letters and endings, which nobody can say by themselves. */
	const words = $derived(
		[...(note?.text.matchAll(/\*\*(.+?)\*\*/g) ?? [])]
			.flatMap(([, word = '']) => (/^[^-].*[^-]$/.test(word) ? word : []))
			.join(', ')
	);

	async function show() {
		try {
			const response = await fetch('/meanwhile', { method: 'POST' });
			const next: Note | null = response.ok ? await response.json() : null;
			if (!next || !(waiting || note)) return;
			note = next;
			shownAt = Date.now();
		} catch {
			// They wait without it.
		}
	}
	$effect(() => {
		if (waiting) {
			const timer = setTimeout(() => note ?? show(), SOON);
			return () => clearTimeout(timer);
		}
		if (note && Date.now() - shownAt > readingTime(note.text) && !box?.contains(document.activeElement)) note = null;
	});

	/** For when they go on. */
	export const clear = () => void (note = null);
</script>

{#if note}
	<aside aria-label="Meanwhile" bind:this={box}>
		<div class="note">
			<div class="what" lang={note.lang} aria-live={hasAsked ? 'polite' : 'off'}>
				<Markdown text={note.text} boldLang={note.learning} />
			</div>
			<div class="buttons">
				<Speak text={words} language={note.learning} />
				<button
					type="button"
					class="round"
					aria-label="Another one"
					onclick={() => {
						hasAsked = true;
						void show();
					}}><Icon name="next" /></button
				>
			</div>
		</div>
	</aside>
{/if}

<style>
	/* Makes room for itself, instead of pushing away what is below it. */
	@keyframes unfold {
		from {
			grid-template-rows: 0fr;
			margin-bottom: -1.5rem;
			opacity: 0;
		}
	}

	aside {
		display: grid;
		grid-template-rows: 1fr;
		grid-template-columns: minmax(0, 1fr);
		max-width: 42rem;
		border-radius: var(--bubble-large);
		background: var(--surface);
		animation: unfold 0.4s ease-out;
	}

	.note {
		display: flex;
		align-items: start;
		gap: 0.5rem;
		min-height: 0;
		overflow: hidden;
	}

	.what {
		flex: 1;
		min-width: 0;
		padding: clamp(1.1rem, 4vw, 1.75rem);
		padding-inline-end: 0;
		font-size: 1.15rem;
		text-wrap: pretty;
	}

	.buttons {
		flex-direction: column;
		gap: 0;
		padding: 0.55rem;
	}
</style>
