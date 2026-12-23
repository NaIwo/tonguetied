<script lang="ts">
	// A few options next to each other, one of which is chosen.
	type Props = {
		name: string;
		/** Said by screen readers, and shown above unless `hideLabel`. */
		label: string;
		hideLabel?: boolean;
		options: readonly (readonly [value: string, name: string])[];
		value: string;
		onpick?: (value: string) => void;
	};
	let { name, label, hideLabel = false, options, value, onpick }: Props = $props();
</script>

<fieldset>
	<legend class={{ 'visually-hidden': hideLabel }}>{label}</legend>
	<div>
		{#each options as [option, title] (option)}
			<label>
				<input
					type="radio"
					{name}
					value={option}
					checked={option === value}
					onchange={() => onpick?.(option)}
				/>
				<span>{title}</span>
			</label>
		{/each}
	</div>
</fieldset>

<style>
	div {
		display: inline-flex;
		flex-wrap: wrap;
		max-width: 100%;
		padding: 0.2rem;
		border-radius: 1.6rem;
		background: var(--raised);
	}

	label {
		position: relative;
		flex: 1 0 auto;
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
		min-height: 2.75rem;
		padding-inline: 1rem;
		border-radius: 1.4rem;
		color: var(--muted);
		font-weight: 600;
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
