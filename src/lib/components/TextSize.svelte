<script lang="ts">
	// How long and how hard a text is to be, in minutes and in plain words. Goes inside of a form.
	import type { Level } from '#lib/levels.ts';
	import { EASES, LENGTHS, minutesOf, wordsFor, type Ease, type Length } from '#lib/reading.ts';
	import Segments from './Segments.svelte';

	type Props = {
		level: Level;
		/** How far they have come to what the level allows, see `Known`. */
		grown: number;
		usual: { length: Length; ease: Ease };
		onpick?: (length: string) => void;
	};
	let { level, grown, usual, onpick }: Props = $props();
	const all = Object.keys(LENGTHS) as Length[];
	const minutes = $derived(all.map((length) => minutesOf(length, level, grown)));
	/** In the first topics every text is read in a minute. */
	const isTold = $derived(new Set(minutes).size === all.length);
	const NAMES: Record<Length, string> = { short: 'Short', medium: 'Medium', long: 'Long' };
	const lengths = $derived(
		all.map(
			(length, index) =>
				[length, isTold ? `${minutes[index]} min` : NAMES[length], `${wordsFor(length, level, grown)} words`] as const
		)
	);
</script>

<div id="length"><Segments name="length" label="How long?" options={lengths} value={usual.length} {onpick} wide /></div>
<div id="ease"><Segments name="ease" label="How hard?" options={EASES} value={usual.ease} wide /></div>
