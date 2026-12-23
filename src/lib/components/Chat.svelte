<script lang="ts">
	// A conversation: a bar that stays at the top, the messages, and a field that stays at the bottom.
	import type { ComponentProps, Snippet } from 'svelte';
	import { trail } from '#lib/trail.svelte.ts';
	import type { TeacherStyle } from '#lib/teacher-styles.ts';
	import Composer from './Composer.svelte';
	import Face from './Face.svelte';
	import Icon from './Icon.svelte';

	type Props = ComponentProps<typeof Composer> & {
		title: string;
		titleLang?: string;
		back: { href: string; name: string };
		/** Whose face is next to the title. */
		character: TeacherStyle;
		/** Buttons in the bar. */
		actions?: Snippet;
		/** Lies over the end of the messages, right above the field. */
		above?: Snippet;
		/** Instead of the field. */
		dock?: Snippet | undefined;
		children: Snippet;
	};
	let { title, titleLang, back, character, actions, above, dock, children, ...composer }: Props =
		$props();

	const way = $derived(trail.last ?? back);

	/** Keeps the messages where they were when a longer text makes the field grow over them. */
	function makeRoom(footer: HTMLElement) {
		let height = footer.offsetHeight;
		const observer = new ResizeObserver(() => {
			const grown = footer.offsetHeight - height;
			height += grown;
			if (grown > 0 && !dock) scrollBy(0, grown);
		});
		observer.observe(footer);
		return () => observer.disconnect();
	}
</script>

<div class="bar">
	<div class={['column', { wide: dock }]}>
		<a class="round" href={way.href} aria-label={way.name}><Icon name="back" /></a>
		<!-- Without the field, there is a larger one on the page. -->
		{#if !dock}<div class="face"><Face {character} talking={composer.busy} /></div>{/if}
		<h1 tabindex="-1" lang={titleLang} dir="auto">{title}</h1>
		{@render actions?.()}
	</div>
</div>

<main class={['column', { wide: dock }]}>{@render children()}</main>

<footer {@attach makeRoom}>
	<div class="column">
		{#if above}<div class="above">{@render above()}</div>{/if}
		{#if dock}{@render dock()}{:else}<Composer {...composer} />{/if}
	</div>
</footer>

<style>
	.column {
		position: relative;
		width: min(100%, 44rem + 2 * var(--gutter));
		margin-inline: auto;
		padding-inline: var(--gutter);
	}

	.wide {
		width: min(100%, 66rem + 2 * var(--gutter));
	}

	.bar {
		border-bottom: 1px solid var(--separator);
		background: var(--ground);
	}

	.bar .column {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.6rem;
		min-height: 3.75rem;
		padding-block: 0.35rem;
	}

	.round {
		margin-inline: -0.75rem -0.4rem;
	}

	/* Not on a low screen, such as a phone with its keyboard open. */
	@media (min-height: 30rem) {
		.bar {
			position: sticky;
			z-index: 3;
			top: 0;
		}
	}

	h1 {
		display: -webkit-box;
		flex: 1 1 5rem;
		min-width: 0;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		font-size: clamp(1.1rem, 4.5vw, 1.35rem);
	}

	.face {
		flex: none;
		width: 2.1rem;
	}

	/* On a small phone the title needs the room, or the buttons would go to a second line. */
	@media (max-width: 23rem) {
		.face {
			display: none;
		}
	}

	.bar :global(.menu) {
		margin-inline: auto -0.6rem;
	}

	main {
		display: grid;
		flex: 1 0 auto;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.4rem;
		padding-block: 1.25rem;
	}

	footer {
		position: sticky;
		z-index: 2;
		bottom: 0;
		padding-block: 0.6rem max(0.75rem, env(safe-area-inset-bottom));
		background: var(--ground);
	}

	.above {
		position: absolute;
		inset: auto var(--gutter) 100%;
	}
</style>
