<script lang="ts">
	// A list to pick one from. The keys 1 to 9 pick too, see Exercise.svelte.
	type Props = {
		options: string[];
		label: string;
		lang: string;
		/** Keeps two lists in one exercise apart. */
		name?: string;
		/** Once it is answered. */
		done?: { picked: string; right: string } | null;
		onpick?: (option: string) => void;
	};
	let { options, label, lang, name = 'answer', done = null, onpick }: Props = $props();
</script>

<fieldset disabled={Boolean(done)}>
	<legend class="visually-hidden">{label}</legend>
	{#each options as option, index (option)}
		{const isRight = $derived(done?.right === option)}
		{const isPicked = $derived(done?.picked === option)}
		<label class={{ right: isRight, wrong: isPicked && !isRight, other: done && !isRight && !isPicked }}>
			<input
				type="radio"
				{name}
				value={option}
				checked={isPicked}
				data-key
				onchange={() => onpick?.(option)}
			/>
			<kbd aria-hidden="true">{index + 1}</kbd>
			<span {lang} dir="auto">{option}</span>
			{#if isRight}
				<span class="visually-hidden">Right</span>
			{:else if isPicked}
				<span class="visually-hidden">Wrong</span>
			{/if}
		</label>
	{/each}
</fieldset>

<style>
	fieldset {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.6rem;
	}

	label {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.9rem;
		min-height: 3.5rem;
		padding: 0.75rem 1.2rem;
		border: 2px solid transparent;
		border-radius: var(--bubble);
		background: var(--raised);
		font-size: 1.1rem;
		font-weight: 550;
		line-height: 1.35;
		overflow-wrap: anywhere;
		cursor: pointer;
	}

	input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border-radius: inherit;
		opacity: 0;
		cursor: pointer;
	}

	label:has(:checked) {
		border-color: var(--text);
	}

	label:has(:focus-visible) {
		outline: 3px solid var(--text);
		outline-offset: 3px;
	}

	kbd {
		display: none;
		color: var(--muted);
		font: 600 0.95rem var(--body);
	}

	fieldset:disabled :is(label, input) {
		cursor: default;
	}

	label.right {
		border-color: var(--success);
	}

	label.wrong {
		border-color: var(--accent);
	}

	.wrong span {
		text-decoration: line-through;
		text-decoration-color: var(--accent);
		text-decoration-thickness: 2px;
	}

	.other {
		background: var(--surface);
		color: var(--muted);
	}

	@media (hover: hover) and (pointer: fine) {
		kbd {
			display: block;
		}

		fieldset:enabled label:hover {
			border-color: var(--muted);
		}

		fieldset:enabled label:has(:checked) {
			border-color: var(--text);
		}
	}

	@media (forced-colors: active) {
		label:has(:checked) {
			border-color: Highlight;
		}
	}
</style>
