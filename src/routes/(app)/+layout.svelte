<script lang="ts">
	import { afterNavigate, beforeNavigate, invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import Icon from '#lib/components/Icon.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import { FULL_SCREEN, MODES } from '#lib/modes.ts';
	import { player } from '#lib/voice.svelte.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const isFullScreen = $derived(FULL_SCREEN.some((path) => page.route.id === `/(app)${path}`));

	// So that a day of flashcards starts and ends where the learner is, see server/day.ts.
	$effect(() => {
		const zone = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone);
		document.cookie = `tz=${zone}; path=/; max-age=31536000; samesite=lax`;
	});

	$effect(() => player.setUp(data.voice));
	$effect(() => player.watchBrowser());
	beforeNavigate(({ from, to }) => {
		if (from?.url.pathname !== to?.url.pathname) player.stop();
	});
	// The voices take longer to start than the app.
	afterNavigate(({ type }) => {
		if (type !== 'enter' && !data.voice.isUp) void invalidate('app:voice');
	});
</script>

{#snippet place(href: string, name: string, icon: (typeof MODES)[number]['icon'])}
	{const isInside = $derived(`${page.url.pathname}/`.startsWith(`${href}/`))}
	<a
		{href}
		class={['place', { inside: isInside, settings: href === '/settings' }]}
		aria-current={page.url.pathname === href ? 'page' : undefined}
	>
		<Icon name={icon} />
		{name}
	</a>
{/snippet}

<div class={['app', { full: isFullScreen, menu: data.hasCourse }]}>
	{#if data.hasCourse}
		<nav aria-label="Main">
			<div class="logo"><Logo quiet /></div>
			{#each MODES as { href, name, icon } (href)}{@render place(href, name, icon)}{/each}
			{@render place('/settings', 'Settings', 'settings')}
		</nav>
	{:else}
		<header>
			<Logo />
			<form method="POST" action="/settings?/logout"><button class="link">Log out</button></form>
		</header>
	{/if}
	<div class="page">{@render children()}</div>
</div>

<style>
	.app,
	.page {
		display: flex;
		flex-direction: column;
	}

	.app {
		min-height: 100svh;
	}

	.page {
		flex: 1 0 auto;
		min-width: 0;
	}

	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 1rem var(--gutter) 0;
	}

	.place {
		display: flex;
		color: var(--muted);
		font-weight: 600;
		text-decoration: none;
	}

	.place:hover,
	.inside {
		color: var(--text);
	}

	.place :global(svg) {
		border-radius: var(--bubble);
	}

	.app {
		/* What the menu takes on the left. */
		--side: 0rem;
	}

	/* On a phone: tabs within reach of a thumb. */
	@media (max-width: 63.99rem) {
		.menu:not(.full) {
			--tabs: calc(4.25rem + env(safe-area-inset-bottom));
		}

		.logo {
			display: none;
		}

		nav {
			position: fixed;
			z-index: 4;
			inset: auto 0 0;
			display: grid;
			grid-template-columns: repeat(5, minmax(0, 1fr));
			justify-content: center;
			height: var(--tabs);
			padding: 0 max(0.25rem, 50vw - 17rem) env(safe-area-inset-bottom);
			border-top: 1px solid var(--separator);
			background: var(--surface);
		}

		.full nav {
			display: none;
		}

		.place {
			flex-direction: column;
			align-items: center;
			justify-content: center;
			gap: 0.2rem;
			/* As in other apps, these do not grow with the text: there are five on one line. */
			font-size: 12px;
			line-height: 1.2;
		}

		.place :global(svg) {
			width: 3.4rem;
			height: 1.85rem;
			padding: 0.2rem;
		}

		.inside :global(svg) {
			background: var(--text);
			color: var(--ground);
		}
	}

	@media (min-width: 64rem) {
		.menu {
			--side: 14.5rem;
			--indent: max(0px, (100% - 64rem - 2 * var(--gutter)) / 2);

			display: grid;
			grid-template-columns: var(--side) minmax(0, 1fr);
		}

		nav {
			position: sticky;
			top: 0;
			display: flex;
			flex-direction: column;
			gap: 0.25rem;
			height: 100svh;
			padding: 1.6rem 0.9rem 1rem;
			overflow-y: auto;
			background: var(--surface);
		}

		.logo {
			padding: 0 0.9rem 1.4rem;
		}

		.place {
			align-items: center;
			gap: 0.8rem;
			min-height: 3rem;
			padding-inline: 0.9rem;
			border-radius: var(--bubble);
		}

		.place :global(svg) {
			width: 1.45rem;
			height: 1.45rem;
		}

		.place:hover {
			background: var(--raised);
		}

		.inside,
		.inside:hover {
			background: var(--text);
			color: var(--ground);
		}

		.settings {
			margin-top: auto;
		}
	}
</style>
