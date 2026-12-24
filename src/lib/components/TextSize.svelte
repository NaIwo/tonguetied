<script lang="ts">
	// How long and how hard a text is to be, in minutes and in plain words. Goes inside of a form.
	import type { Level } from '#lib/levels.ts';
	import { EASES, LENGTHS, wordsFor, type Ease, type Length } from '#lib/reading.ts';
	import Segments from './Segments.svelte';

	type Props = {
		level: Level;
		usual: { length: Length; ease: Ease };
		onpick?: (length: string) => void;
	};
	let { level, usual, onpick }: Props = $props();
	const lengths = $derived(
		Object.entries(LENGTHS).map(
			([length, minutes]) => [length, `${minutes} min`, `${wordsFor(length as Length, level)} words`] as const
		)
	);
</script>

<div id="length"><Segments name="length" label="How long?" options={lengths} value={usual.length} {onpick} wide /></div>
<div id="ease"><Segments name="ease" label="How hard?" options={EASES} value={usual.ease} wide /></div>
