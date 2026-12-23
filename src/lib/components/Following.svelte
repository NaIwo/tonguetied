<script lang="ts">
	// Goes along with the voice: a mark on the word that is being said, wherever on the page that is.
	// Stands beside the text, in an element with a `position`.
	import { bringIntoView } from '#lib/in-view.ts';
	import { wordAt, type Place } from '#lib/timing.ts';
	import { player } from '#lib/voice.svelte.ts';

	type Props = {
		/** The line that is read, as it stands on the page. */
		text: string;
		language: string;
		/** What it stands in, and how many letters come before it there. */
		inside: Element | undefined;
		start?: number;
	};
	let { text, language, inside, start = 0 }: Props = $props();

	let mark = $state<HTMLElement>();
	$effect(() => player.watchWords());

	/** Where some letters are. A word may be made of several elements. */
	function boxOf(root: Element, { from, to }: Place) {
		const range = document.createRange();
		const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
		let end = 0;
		let hasBegun = false;
		for (let node; (node = texts.nextNode()); ) {
			const before = end;
			end += node.textContent?.length ?? 0;
			if (!hasBegun && end > from) {
				range.setStart(node, from - before);
				hasBegun = true;
			}
			if (end < to) continue;
			range.setEnd(node, to - before);
			break;
		}
		const boxes = hasBegun ? [...range.getClientRects()].filter(({ width }) => width > 0) : [];
		const [first] = boxes;
		if (!first) return null;
		// Of a word that goes on in the next line, the beginning.
		const row = boxes.filter(({ top }) => Math.abs(top - first.top) < first.height / 2);
		const [left, right] = [Math.min(...row.map(({ left }) => left)), Math.max(...row.map(({ right }) => right))];
		return { left, right, top: first.top, height: first.height };
	}

	/** Before a word is heard, the eye has to be there. In seconds. */
	const AHEAD = 0.05;

	$effect(() => {
		const { timing, state } = player;
		if (!mark || !inside || !timing || state !== 'playing') return;
		const [own, root, language_] = [mark, inside, language];
		const find = wordAt(text, language_, timing);
		let last: Place | null = null;
		let row = NaN;
		let frame = 0;
		const step = () => {
			frame = requestAnimationFrame(step);
			const place = find(player.time + AHEAD);
			if (place === last) return;
			last = place;
			const box = place && boxOf(root, { from: start + place.from, to: start + place.to });
			own.hidden = !box;
			if (!box) return;
			const around = own.offsetParent?.getBoundingClientRect();
			const [x, y] = [box.left - (around?.left ?? 0), box.top - (around?.top ?? 0)];
			// Into the next line it jumps, as the eyes do.
			own.classList.toggle('glides', Math.abs(y - row) < box.height / 2);
			row = y;
			own.style.translate = `${x}px ${y}px`;
			own.style.width = `${box.right - box.left}px`;
			own.style.height = `${box.height}px`;
			bringIntoView([own]);
		};
		step();
		return () => {
			cancelAnimationFrame(frame);
			own.hidden = true;
		};
	});
</script>

<i bind:this={mark} hidden aria-hidden="true"></i>

<style>
	/* On top of the text, as a bubble may lie behind it, but never over its letters. */
	i {
		position: absolute;
		top: 0;
		left: 0;
		border-radius: 0.4em 0.4em 0.4em 0.1em;
		background: var(--saying);
		mix-blend-mode: var(--saying-blend);
		pointer-events: none;
	}

	i:global(.glides) {
		transition:
			translate 0.12s ease-out,
			width 0.12s ease-out;
	}
</style>
