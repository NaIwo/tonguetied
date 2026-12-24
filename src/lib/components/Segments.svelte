<script lang="ts">
	// A few options next to each other, one of which is chosen.
	type Props = {
		name: string;
		/** Said by screen readers, and shown above unless `hideLabel`. */
		label: string;
		hideLabel?: boolean;
		/** `detail` is a second, smaller line. */
		options: readonly (readonly [value: string, name: string, detail?: string])[];
		value: string;
		/** As wide as there is room, for what somebody has to decide now. */
		wide?: boolean;
		onpick?: (value: string) => void;
	};
	let { name, label, hideLabel = false, options, value, wide = false, onpick }: Props = $props();
</script>

<fieldset>
	<legend class={{ 'visually-hidden': hideLabel }}>{label}</legend>
	<div class={{ wide }}>
		{#each options as [option, title, detail] (option)}
			<label>
				<input
					type="radio"
					{name}
					value={option}
					checked={option === value}
					onchange={() => onpick?.(option)}
				/>
				<span class={{ word: !title.includes(' ') }}>{title}{#if detail}<small><i class="visually-hidden">,</i> {detail}</small>{/if}</span>
			</label>
		{/each}
	</div>
</fieldset>

<style>
	/* All on one line and equally wide. A long name breaks inside of its own place. */
	div {
		display: inline-grid;
		grid-auto-columns: minmax(min-content, 1fr);
		grid-auto-flow: column;
		max-width: 100%;
		padding: 0.2rem;
		border-radius: 1.6rem;
		background: var(--raised);
	}

	.wide {
		display: grid;
		border-radius: 1.7rem 1.7rem 1.7rem 0.45rem;
	}

	.wide span {
		align-content: center;
		min-height: 3.1rem;
		border-radius: 1.45rem 1.45rem 1.45rem 0.3rem;
		font-size: 1.0625rem;
	}

	small {
		color: inherit;
		font-weight: 500;
		white-space: normal;
	}

	label {
		position: relative;
		cursor: pointer;
	}

	input[type='radio'] {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		opacity: 0;
		cursor: pointer;
	}

	span {
		display: grid;
		place-items: center;
		min-width: 3rem;
		height: 100%;
		min-height: 2.75rem;
		padding: 0.35rem clamp(0.55rem, 3vw, 1rem);
		border-radius: 1.4rem;
		color: var(--muted);
		font-weight: 600;
		line-height: 1.2;
		text-align: center;
	}

	/* Not at a hyphen either. */
	.word {
		white-space: nowrap;
	}

	/* One below the other when the text is so large that there is no room. */
	@media (max-width: 17rem) {
		div {
			grid-auto-flow: row;
		}
	}

	label:hover span {
		color: var(--text);
	}

	input:checked + span {
		background: var(--text);
		color: var(--ground);
	}

	input:focus-visible + span {
		outline: 3px solid var(--text);
		outline-offset: 2px;
	}

	@media (forced-colors: active) {
		input:checked + span {
			background: Highlight;
			forced-color-adjust: none;
		}
	}
</style>
