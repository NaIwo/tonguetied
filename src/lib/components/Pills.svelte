<script lang="ts">
	// A choice of one, for more options than `Segments` has room for.
	type Props = {
		name: string;
		label: string;
		hideLabel?: boolean;
		options: readonly (readonly [value: string, name: string])[];
		value: string;
	};
	let { name, label, hideLabel = false, options, value }: Props = $props();
</script>

<fieldset>
	<legend class={{ 'visually-hidden': hideLabel }}>{label}</legend>
	<div class="chips">
		{#each options as [option, title] (option)}
			<label class="chip">
				<input type="radio" {name} value={option} checked={option === value} />{title}
			</label>
		{/each}
	</div>
</fieldset>

<style>
	.chips {
		gap: 0.5rem;
	}

	.chip {
		position: relative;
	}

	.chip input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		opacity: 0;
	}

	.chip:has(:checked),
	.chip:has(:checked):hover {
		background: var(--text);
		color: var(--ground);
	}

	.chip:has(:focus-visible) {
		outline: 3px solid var(--text);
		outline-offset: 3px;
	}

	@media (forced-colors: active) {
		.chip:has(:checked) {
			border: 2px solid Highlight;
		}
	}
</style>
