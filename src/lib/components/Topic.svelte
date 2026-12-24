<script lang="ts">
	// What something should be about, in their own words, with a few ideas to begin with. Goes inside of
	// a form.
	import Field from './Field.svelte';

	type Props = {
		name?: string;
		label: string;
		value?: string;
		error?: string | undefined;
		max: number;
		ideas: string[];
		/** What the ideas are written in. */
		lang?: string;
	};
	let { name = 'about', label, value = '', error, max, ideas, lang }: Props = $props();
	/** An idea goes into the field, where they can change it. */
	let text = $derived(value);
</script>

<div>
	<Field
		{name}
		{label}
		{error}
		value={text}
		oninput={(event) => (text = event.currentTarget.value)}
		autocomplete="off"
		maxlength={max}
		required={false}
	/>
	{#if ideas.length}
		<ul class="chips" aria-label="Ideas" {lang}>
			{#each ideas as idea (idea)}
				<li><button type="button" class="chip" onclick={() => (text = idea)}>{idea}</button></li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	div {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
	}

	li {
		max-width: 100%;
	}

	@media (scripting: none) {
		.chips {
			display: none;
		}
	}
</style>
