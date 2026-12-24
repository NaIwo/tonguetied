<script lang="ts">
	import type { Snippet } from 'svelte';

	type Option = { value: string; title: string; note: string; lang?: string; rtl?: boolean };
	type Props = {
		name: string;
		options: Option[];
		/** The value that is chosen now. */
		chosen: string | null;
		picture?: Snippet<[value: string]>;
		/** One below the other, for notes that are sentences. */
		wide?: boolean;
	};
	let { name, options, chosen, picture, wide = false }: Props = $props();
</script>

<ul class={{ wide }}>
	{#each options as { value, title, note, lang, rtl } (value)}
		<li>
			<button {name} {value} aria-pressed={value === chosen}>
				{#if picture}<span class="picture">{@render picture(value)}</span>{/if}
				<span class="title" {lang} dir={rtl ? 'rtl' : undefined}>{title}</span>
				<span>{note}</span>
			</button>
		</li>
	{/each}
</ul>

<style>
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 8.5rem), 1fr));
		gap: 0.6rem;
	}

	.wide {
		grid-template-columns: minmax(0, 1fr);
	}

	button {
		display: grid;
		align-content: start;
		gap: 0.15rem;
		width: 100%;
		height: 100%;
		padding: 0.9rem 1.1rem 1rem;
		border: 2px solid transparent;
		border-radius: var(--bubble);
		background: var(--surface);
		color: var(--muted);
		font: 500 1rem / 1.4 var(--body);
		text-align: left;
		cursor: pointer;
	}

	button:hover {
		border-color: var(--muted);
	}

	.title {
		color: var(--text);
		font: 650 1.2rem / 1.4 var(--display);
		letter-spacing: -0.015em;
		text-align: left;
		white-space: nowrap;
	}

	.picture {
		width: 3.5rem;
		margin-bottom: 0.5rem;
	}

	[aria-pressed='true'] {
		position: relative;
		border-color: var(--text);
		background: var(--raised);
		color: var(--text);
	}

	[aria-pressed='true']::after {
		position: absolute;
		top: 0.9rem;
		right: 1rem;
		width: 0.4rem;
		height: 0.8rem;
		border: solid var(--text);
		border-width: 0 3px 3px 0;
		rotate: 40deg;
		content: '';
	}

	@media (forced-colors: active) {
		[aria-pressed='true'] {
			border-color: Highlight;
		}
	}
</style>
