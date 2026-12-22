<script lang="ts">
	import { page } from '$app/state';
	import { MODES } from '#lib/modes.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const tabs = [
		{ href: '/settings', name: 'General' },
		...MODES.flatMap(({ settings, name }) => (settings ? [{ href: settings, name }] : []))
	];
</script>

<main>
	<h1>Settings</h1>
	<nav aria-label="Settings">
		{#each tabs as { href, name } (href)}
			<a {href} aria-current={page.url.pathname === href ? 'page' : undefined}>{name}</a>
		{/each}
	</nav>
	{@render children()}
</main>

<style>
	main {
		display: grid;
		gap: 2.5rem clamp(2rem, 6vw, 6rem);
		width: min(100%, 80rem);
		margin-inline: auto;
		padding: 0.75rem var(--gutter) 5rem;
	}

	main > :global(*) {
		min-width: 0;
	}

	h1 {
		margin: 0 0 -1.25rem;
		font: 700 clamp(1.75rem, 6vw, 2.5rem) / 1.15 var(--display);
		letter-spacing: -0.015em;
	}

	nav {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
	}

	a {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		padding-inline: 1.2rem;
		border-radius: 1.4rem 1.4rem 1.4rem 0.3rem;
		background: var(--surface);
		text-decoration: none;
	}

	a:hover {
		text-decoration: underline;
	}

	[aria-current] {
		background: var(--text);
		color: var(--ground);
	}

	main :global(h2) {
		margin: 0 0 1.25rem;
		overflow-wrap: anywhere;
		font: 650 1.25rem / 1.3 var(--display);
		letter-spacing: -0.015em;
	}

	@media (min-width: 60rem) {
		main {
			grid-template-columns: 1fr 1fr;
		}

		h1,
		nav,
		main > :global(.wide) {
			grid-column: 1 / -1;
		}
	}
</style>
