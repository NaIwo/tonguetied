<script lang="ts">
	import Marked from '../Marked.svelte';
	import type { KindProps } from './kinds.ts';
	import Letters from './Letters.svelte';

	let { asked, done, languages, hear }: KindProps<'details'> = $props();

	const id = $props.id();
</script>

<div class="form">
	{#each asked.fields as label, index (index)}
		{const part = $derived(done?.checked.parts[index])}
		<div class="field">
			{#if done && part}
				<span class="label" lang={languages.explained} dir="auto">{label}</span>
				<p lang={languages.learning} dir="auto">
					<Marked segments={part.yours.length ? part.yours : [{ text: '', right: part.right }]} />
				</p>
				{@render hear?.(done.exercise.fields[index]?.line ?? 0, 'icon')}
			{:else}
				<label class="label" for="{id}-{index}" lang={languages.explained} dir="auto">{label}</label>
				<input
					type="text"
					id="{id}-{index}"
					name="answer{index}"
					lang={languages.learning}
					maxlength="100"
					autocomplete="off"
					autocapitalize="off"
					autocorrect="off"
					spellcheck="false"
					enterkeyhint={index < asked.fields.length - 1 ? 'next' : 'go'}
				/>
			{/if}
		</div>
	{/each}
	{#if !done}<Letters lang={languages.learning} />{/if}
</div>
{#if !done}{@render hear?.(asked.part)}{/if}

<style>
	.form {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
	}

	/* The name next to the field where there is room, or a phone would only show half of the form. */
	.field {
		display: grid;
		grid-template-columns: minmax(6.5rem, 2fr) 3fr;
		align-items: center;
		gap: 0.25rem 0.75rem;
	}

	.field:has(p) {
		grid-template-columns: minmax(6.5rem, 2fr) 3fr auto;
	}

	.label {
		color: var(--muted);
		font-weight: 600;
		line-height: 1.3;
		overflow-wrap: anywhere;
	}

	p {
		font-size: 1.15rem;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
</style>
