<script lang="ts">
	// It is answered by saying it: what was heard is sent by itself.
	import { tick } from 'svelte';
	import { answerFrom, FINE, offIn } from '#lib/exercises/aloud.ts';
	import type { HeardWord } from '#lib/pronunciation.ts';
	import Pronounce from '../Pronounce.svelte';
	import type { KindProps } from './kinds.ts';

	let { asked, done, languages }: KindProps<'aloud'> = $props();

	let answer = $state('');
	let field = $state<HTMLInputElement>();
	const off = $derived(done?.checked.result === 'wrong' ? (offIn(asked.text, done.answer) ?? []) : []);

	/** They say that it was right, so what was off is not there any more. */
	const isTrusted = $derived(done?.checked.result === 'right' && done.answer !== FINE);

	/** Once it is answered, they can go on trying, and that changes nothing here. */
	async function onheard(words: HeardWord[]) {
		if (done) return;
		answer = answerFrom(words);
		await tick();
		field?.form?.requestSubmit();
	}
</script>

{#if !done}<input type="hidden" name="answer" value={answer} bind:this={field} />{/if}
{#key isTrusted}
	<Pronounce
		text={asked.text}
		language={languages.learning}
		{off}
		main={!done}
		quiet={!!done}
		right={done?.checked.result === 'right'}
		filled
		{onheard}
	>
		{#if asked.meaning}<p class="muted" lang={languages.native} dir="auto">{asked.meaning}</p>{/if}
	</Pronounce>
{/key}
