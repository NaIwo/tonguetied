<script lang="ts">
	import { untrack } from 'svelte';
	import { fromAction } from 'svelte/attachments';
	import { enhance } from '$app/forms';
	import { afterNavigate, beforeNavigate } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import Icon from '#lib/components/Icon.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import SaySheet from '#lib/components/SaySheet.svelte';
	import Strip from '#lib/components/Strip.svelte';
	import { FULL_SCREEN, MODES, placeOf } from '#lib/modes.ts';
	import { describeProblem } from '#lib/natural.ts';
	import { news } from '#lib/news.svelte.ts';
	import { refresh } from '#lib/refresh.ts';
	import { say } from '#lib/say.svelte.ts';
	import { talk } from '#lib/talk.svelte.ts';
	import { trail } from '#lib/trail.svelte.ts';
	import { player } from '#lib/voice.svelte.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	/** Where everything belongs that has no place of its own in the menu. */
	const HOME = '/today';

	/** Where they are going counts at once, or a tap seems to do nothing until the page is there. */
	const address = $derived((navigating.to ?? page).url?.pathname ?? page.url.pathname);
	const isInside = (href: string) => `${address}/`.startsWith(`${href}/`);
	const place = $derived(MODES.find(({ href }) => isInside(href)));
	const isFullScreen = $derived(FULL_SCREEN.some((path) => page.route.id === `/(app)${path}`));

	// They may leave what is being made, wherever they go, and are told when it is there. Not in the
	// middle of something else, though.
	$effect(() => {
		void data.news;
		news.forget();
	});
	const isWaiting = $derived(
		news.of().some(({ state, href }) => state.is === 'making' && href !== page.url.pathname)
	);
	$effect(() => news.setUp());
	$effect(() => (isWaiting ? news.watch() : undefined));
	const ready = $derived(
		isFullScreen
			? undefined
			: news.elsewhere(({ way }) => address === HOME || isInside(placeOf(way)))
	);
	const isNewIn = (href: string) =>
		!isInside(href) && news.of().some(({ way, state }) => state.is === 'ready' && placeOf(way) === href);

	// So that a day of reviews starts and ends where the learner is, see server/day.ts.
	$effect(() => {
		const zone = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone);
		document.cookie = `tz=${zone}; path=/; max-age=31536000; samesite=lax`;
	});

	$effect(() => player.setUp(data.voice));
	$effect(() => player.watchBrowser());
	$effect(() => player.watchHands());
	const isNatural = $derived(data.voice.isNatural);
	// Whether the built-in voice had to read instead shows only afterwards. Everything that is saved
	// meanwhile brings `data.voice` again, which must not put this off for good.
	$effect(() => {
		if (!isNatural) return;
		let timer: ReturnType<typeof setTimeout> | undefined;
		player.onanswer = () => {
			clearTimeout(timer);
			timer = setTimeout(() => void refresh('app:voice'), 1000);
		};
		return () => {
			clearTimeout(timer);
			player.onanswer = () => {};
		};
	});
	/** Not while they are in the middle of a page, as it would move away under their thumb. */
	let isNews = $state(untrack(() => Boolean(data.voice.problem)));
	/** On the page about it, it is written down anyway. */
	const problem = $derived(
		page.url.pathname === '/settings/listening' || !isNews ? null : data.voice.problem
	);
	beforeNavigate(({ from, to, type }) => {
		if (from?.url.pathname === to?.url.pathname) return;
		// A talk that could not begin must not begin in another lesson.
		if (type === 'link' && !talk.isAboutToBegin) talk.isOn = false;
		player.stop();
		say.open = null;
	});
	// The voices take longer to start than the app.
	afterNavigate(({ type, from, to }) => {
		if (to) trail.follow(from?.url ?? null, to.url);
		// All other pages lead back to what has to be chosen first.
		if (!data.hasCourse) trail.forget();
		isNews = Boolean(data.voice.problem);
		if (type === 'enter') return;
		if (!data.voice.isUp) void refresh('app:voice');
		// They may have just seen it.
		if (news.of().length) void news.ask();
	});

	/** They stay where they are, although the form belongs to another page. */
	const close = (form: HTMLFormElement) =>
		enhance(form, () => async () => {
			await refresh('app:voice');
			content.focus({ preventScroll: true });
		});

	let content: HTMLElement;
	/** Not by the address: every form sent after that would bring the focus back up here. */
	function skip(event: MouseEvent) {
		event.preventDefault();
		content.focus();
	}
</script>

<!-- What they have said and what has not arrived is only on this page. -->
<svelte:window
	onbeforeunload={(event) => {
		if (talk.hasUnsent) event.preventDefault();
	}}
/>

{#if navigating.to}<div class="going" aria-hidden="true"></div>{/if}

<div class={['app', { full: isFullScreen, menu: data.hasCourse }]}>
	<a class="button skip" href="#content" onclick={skip}>Skip to content</a>
	{#if data.hasCourse}
		<nav aria-label="Main">
			<div class="logo"><Logo quiet /></div>
			{#each MODES as { href, name, icon, onlyWide } (href)}
				<a
					{href}
					class={[
						'place',
						{
							inside: isInside(href) || (href === HOME && !place),
							'inside-on-phone': href === HOME && place?.onlyWide,
							after: href === '/path',
							settings: href === '/settings',
							'only-wide': onlyWide
						}
					]}
					aria-current={page.url.pathname === href ? 'page' : isInside(href) ? 'true' : undefined}
				>
					<Icon name={icon} />
					{name}
					{#if isNewIn(href)}<span class="dot"><span class="visually-hidden">, something is ready</span></span>{/if}
				</a>
			{/each}
		</nav>
	{:else}
		<header>
			<Logo />
			<Menu label="Account">
				<form method="POST" action="/settings?/logout"><button class="item">Log out</button></form>
				<a class="item" href="/settings/account">Delete account</a>
			</Menu>
		</header>
	{/if}
	<div class="page" id="content" tabindex="-1" bind:this={content}>
		<div class="notice" role="status">
			{#if problem}
				<div>
					<p>
						{describeProblem(problem)}
						<a href="/settings/listening">Change</a>
					</p>
					<form method="POST" action="/settings/listening?/told" {@attach fromAction(close)}>
						<button class="round" aria-label="Close"><Icon name="close" /></button>
					</form>
				</div>
			{/if}
		</div>
		{@render children()}
	</div>
	<div class="news" role="status">
		{#if ready}<Strip one={ready} onclose={() => news.putAside(ready)} />{/if}
	</div>
	{#if say.open}<SaySheet {...say.open} />{/if}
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

	/* Only seen when a page keeps somebody waiting. */
	.going {
		position: fixed;
		z-index: 7;
		inset: 0 0 auto;
		height: 3px;
		background: var(--text);
		transform-origin: left;
		animation: going 8s 0.15s cubic-bezier(0.1, 0.7, 0.2, 1) both;
	}

	@keyframes going {
		from {
			transform: scaleX(0);
		}
		to {
			transform: scaleX(0.95);
		}
	}

	/* In line with the narrow pages under it. */
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: min(100%, 42rem + 2 * var(--gutter));
		margin-inline: auto;
		padding: 1rem var(--gutter) 0;
	}

	.page:focus-visible {
		outline: none;
	}

	/* For the keyboard: there once it has the focus. */
	.skip {
		position: fixed;
		z-index: 6;
		inset: 0.75rem auto auto 0.75rem;
	}

	.skip:not(:focus) {
		opacity: 0;
		pointer-events: none;
		translate: 0 -200%;
	}

	/* Above the title and as wide as the page, so that it covers nothing. */
	.notice {
		width: min(100%, 64rem + 2 * var(--gutter));
		margin-inline: auto;
		padding-inline: var(--gutter);
	}

	/* Room for a thumb, without pushing the lines apart. */
	.notice a {
		padding-block: 0.75rem;
	}

	.notice form {
		flex: none;
	}

	.notice > div {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		max-width: 42rem;
		margin-top: 0.75rem;
		padding: 0.6rem 0.5rem 0.6rem 1.1rem;
		border-radius: var(--bubble);
		background: var(--raised);
		line-height: 1.4;
	}

	.place {
		position: relative;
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

	/* There is something new. */
	.dot {
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: var(--text);
	}

	/* Above the tabs, or in the corner of a larger screen. */
	.news {
		position: fixed;
		z-index: 4;
		right: var(--gutter);
		bottom: calc(var(--tabs) + 0.75rem);
		left: var(--gutter);
	}

	.news:empty {
		display: none;
	}

	.news > :global(.strip) {
		margin-inline: auto;
		box-shadow: var(--shadow);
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
			grid-template-columns: repeat(6, minmax(0, 1fr));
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
			/* As in other apps, these do not grow with the text: there are six on one line. */
			font-size: 12px;
			line-height: 1.2;
		}

		.dot {
			position: absolute;
			top: 0.35rem;
			left: calc(50% + 0.8rem);
			box-shadow: 0 0 0 3px var(--surface);
		}

		.place :global(svg) {
			width: min(3.2rem, 100%);
			height: 1.85rem;
			padding: 0.2rem;
		}

		.only-wide {
			display: none;
		}

		.inside-on-phone {
			color: var(--text);
		}

		:is(.inside, .inside-on-phone) :global(svg) {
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

		/* What one does comes first, then how far one is. */
		.after {
			margin-top: 1.25rem;
		}

		.after::before {
			position: absolute;
			inset: -0.65rem 0.9rem auto;
			border-top: 1px solid var(--separator);
			content: '';
		}

		.settings {
			margin-top: auto;
		}

		.dot {
			margin-inline-start: auto;
		}

		.news {
			right: 1.5rem;
			bottom: 1.5rem;
			left: auto;
			width: 27rem;
		}
	}
</style>
