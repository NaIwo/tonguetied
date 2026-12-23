<script lang="ts">
	// The letters a keyboard may not have. They go into the field of the form that was used last.
	import { LETTERS } from '#lib/exercises/letters.ts';

	let { lang }: { lang: string } = $props();

	type Field = HTMLInputElement | HTMLTextAreaElement;
	const isField = (target: unknown): target is Field =>
		target instanceof HTMLTextAreaElement ||
		(target instanceof HTMLInputElement && target.type === 'text');

	let row = $state<HTMLElement>();
	let field: Field | null = null;
	const letters = $derived(LETTERS[lang] ?? []);

	$effect(() => {
		const form = row?.closest('form');
		const remember = ({ target }: Event) => {
			if (isField(target)) field = target;
		};
		form?.addEventListener('focusin', remember);
		return () => form?.removeEventListener('focusin', remember);
	});

	function write(letter: string) {
		const into = field?.isConnected
			? field
			: row?.closest('form')?.querySelector<Field>('input[type="text"], textarea');
		if (!into) return;
		into.focus();
		into.setRangeText(letter, into.selectionStart ?? 0, into.selectionEnd ?? 0, 'end');
		into.dispatchEvent(new Event('input', { bubbles: true }));
	}
	/** Otherwise the field would lose the focus, and a phone would put its keyboard away. */
	const stay = (event: Event) => event.preventDefault();
</script>

{#if letters.length}
	<div class="letters" role="group" aria-label="Letters" bind:this={row} {lang}>
		{#each letters as letter (letter)}
			<button type="button" onpointerdown={stay} onmousedown={stay} onclick={() => write(letter)}>
				{letter}
			</button>
		{/each}
	</div>
{/if}

<style>
	.letters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}

	button {
		flex: 0 1 2.75rem;
		min-width: 2.1rem;
		height: 2.75rem;
		padding: 0;
		border: 0;
		border-radius: 0.8rem 0.8rem 0.8rem 0.2rem;
		background: var(--raised);
		color: var(--text);
		font: 600 1.1rem var(--body);
		cursor: pointer;
	}

	button:hover {
		background: var(--separator);
	}

	/* They need a script. */
	@media (scripting: none) {
		.letters {
			display: none;
		}
	}
</style>
