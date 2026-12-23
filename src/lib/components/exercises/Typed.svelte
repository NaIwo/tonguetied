<script lang="ts">
	// A field to write the answer in, without the help of the phone, which would write it for them.
	import { focusOnComputer } from './fields.ts';
	import Letters from './Letters.svelte';

	type Props = {
		label: string;
		lang: string;
		name?: string;
		value?: string;
	};
	let { label, lang, name = 'answer', value = $bindable('') }: Props = $props();
</script>

<div>
	<input
		type="text"
		{name}
		{lang}
		dir="auto"
		aria-label={label}
		bind:value
		maxlength="300"
		autocomplete="off"
		autocapitalize="off"
		autocorrect="off"
		spellcheck="false"
		enterkeyhint="go"
		{@attach focusOnComputer}
	/>
	<Letters {lang} />
</div>

<style>
	div {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.6rem;
	}

	input:not([type='checkbox']) {
		min-height: 3.5rem;
		font-size: 1.2rem;
	}
</style>
