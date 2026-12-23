<script lang="ts">
	// The way back to what was left in the middle.
	import Icon from './Icon.svelte';

	type Props = { href: string; title: string; lang?: string; done: number; total: number };
	let { href, title, lang, done, total }: Props = $props();
</script>

<ul class="rows">
	<li>
		<a {href}>
			<span class="title">Go on: <span {lang} dir="auto">{title}</span></span>
			{#if done}<small>{done} of {total}</small>{/if}
			<Icon name="next" />
		</a>
	</li>
</ul>

<style>
	a {
		flex-wrap: wrap;
	}

	.title {
		flex: 1 1 8rem;
		min-width: 0;
	}

	a :global(svg) {
		margin-inline-end: -0.35rem;
		color: var(--line);
	}
</style>
