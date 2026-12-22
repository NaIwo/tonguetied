<script lang="ts">
	import { page } from '$app/state';
	import Logo from '#lib/components/Logo.svelte';
	import { MODES } from '#lib/modes.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const tabs = [...MODES, { href: '/settings', name: 'Settings' }];
	const isOpen = (href: string) =>
		page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);

	// So that a day of flashcards starts and ends where the learner is, see server/day.ts.
	$effect(() => {
		const zone = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone);
		document.cookie = `tz=${zone}; path=/; max-age=31536000; samesite=lax`;
	});
</script>

<div class="app">
	<header>
		<Logo compact />
		<nav aria-label="Main">
			{#each tabs as { href, name } (href)}
				<a
					{href}
					class={{ open: isOpen(href) }}
					aria-current={page.url.pathname === href ? 'page' : undefined}
				>
					{name}
				</a>
			{/each}
		</nav>
	</header>

	{@render children()}
</div>

<style>
	.app {
		display: flex;
		flex-direction: column;
		min-height: 100svh;
	}

	.app > * {
		flex: none;
	}

	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 clamp(0.9rem, 5vw, 2.5rem);
		width: min(100%, 80rem);
		margin-inline: auto;
		padding: 1rem var(--gutter);
	}

	nav {
		display: flex;
		flex-wrap: wrap;
		gap: 0 clamp(0.9rem, 4.5vw, 1.5rem);
	}

	/* All of them on one line. */
	@media (max-width: 22rem) {
		nav {
			gap: 0 0.7rem;
			font-size: 1rem;
		}
	}

	a {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		border-block: 2px solid transparent;
		color: var(--muted);
		text-decoration: none;
	}

	a:hover {
		color: var(--text);
	}

	.open {
		border-bottom-color: var(--accent);
		color: var(--text);
	}
</style>
